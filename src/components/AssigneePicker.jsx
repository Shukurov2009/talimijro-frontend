import React, { useMemo, useState } from "react";
import { Icon } from "./Icon.jsx";
import { Avatar } from "./ui.jsx";
import {
  ASSIGNEE_ROLE_ORDER,
  DIRECTION_ORDER,
  directionLabel,
  roleLabel,
} from "../utils.js";

const COORDINATOR_ROLES = new Set(["district_coordinator", "school_coordinator"]);

function buildGroups(people) {
  const byRole = new Map();
  for (const person of people) {
    if (!byRole.has(person.role)) byRole.set(person.role, []);
    byRole.get(person.role).push(person);
  }

  const groups = [];
  const ordered = [
    ...ASSIGNEE_ROLE_ORDER.filter((role) => byRole.has(role)),
    ...[...byRole.keys()].filter((role) => !ASSIGNEE_ROLE_ORDER.includes(role)),
  ];

  for (const role of ordered) {
    const items = byRole.get(role);
    if (!items || !items.length) continue;
    if (COORDINATOR_ROLES.has(role)) {
      const byDirection = new Map();
      for (const person of items) {
        const key = person.direction || "none";
        if (!byDirection.has(key)) byDirection.set(key, []);
        byDirection.get(key).push(person);
      }
      const directions = [...byDirection.keys()].sort(
        (a, b) => DIRECTION_ORDER.indexOf(a) - DIRECTION_ORDER.indexOf(b),
      );
      for (const direction of directions) {
        groups.push({
          key: `${role}:${direction}`,
          title: `${roleLabel(role)} · ${
            direction === "none" ? "Yo‘nalishsiz" : directionLabel(direction)
          }`,
          role,
          items: byDirection.get(direction),
        });
      }
    } else {
      groups.push({ key: role, title: roleLabel(role), role, items });
    }
  }
  return groups;
}

function buildChips(people, actorRole) {
  const chips = [];
  const push = (key, label, predicate) => {
    const ids = people.filter(predicate).map((person) => person.id);
    if (ids.length) chips.push({ key, label, ids, count: ids.length });
  };

  push("all", "Hammasi", () => true);

  const presentDirections = DIRECTION_ORDER.filter((direction) =>
    people.some((person) => person.direction === direction),
  );
  for (const direction of presentDirections) {
    push(`dir:${direction}`, directionLabel(direction), (person) =>
      person.direction === direction,
    );
  }

  const isCouncil = (person) =>
    person.role === "district_coordinator" || person.role === "district_leader";

  if (people.some(isCouncil)) {
    push("council", "Tuman kengashi", isCouncil);
  }
  if (actorRole === "school_advisor") {
    push(
      "school_council",
      "Maktab kengashi",
      (person) =>
        person.role === "school_coordinator" || person.role === "school_leader",
    );
  }
  if (people.some((person) => person.role === "school_advisor")) {
    push("advisors", "Maktab maslahatchilari", (person) => person.role === "school_advisor");
  }
  if (people.some((person) => person.role === "school_coordinator")) {
    push(
      "school_coordinators",
      "Maktab koordinatorlari",
      (person) => person.role === "school_coordinator",
    );
  }
  if (people.some((person) => person.role === "school_leader")) {
    push("school_leaders", "Maktab liderlari", (person) => person.role === "school_leader");
  }

  return chips;
}

export default function AssigneePicker({
  people = [],
  actorRole,
  selected = [],
  loading = false,
  onChange,
}) {
  const [query, setQuery] = useState("");
  const [openGroups, setOpenGroups] = useState(() => new Set());

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return people;
    return people.filter((person) => {
      const haystack = [
        person.full_name,
        person.email,
        person.school,
        person.direction ? directionLabel(person.direction) : "",
        roleLabel(person.role),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [people, query]);

  const groups = useMemo(() => buildGroups(filtered), [filtered]);
  const chips = useMemo(() => buildChips(people, actorRole), [people, actorRole]);

  function togglePerson(id) {
    if (selectedSet.has(id)) {
      onChange(selected.filter((value) => value !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  function selectIds(ids) {
    const next = new Set(selectedSet);
    for (const id of ids) next.add(id);
    onChange([...next]);
  }

  function removeIds(ids) {
    const drop = new Set(ids);
    onChange(selected.filter((id) => !drop.has(id)));
  }

  function toggleGroup(group) {
    const ids = group.items.map((person) => person.id);
    const allSelected = ids.every((id) => selectedSet.has(id));
    if (allSelected) removeIds(ids);
    else selectIds(ids);
  }

  function toggleChip(chip) {
    const ids = chip.ids;
    const allSelected = ids.every((id) => selectedSet.has(id));
    if (allSelected) removeIds(ids);
    else selectIds(ids);
  }

  function toggleOpen(key) {
    setOpenGroups((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const searching = query.trim().length > 0;

  return (
    <div className="assignee-picker">
      <div className="assignee-top">
        <div className="searchfield assignee-search">
          <Icon name="search" size={15} />
          <input
            type="search"
            aria-label="Ijrochini qidirish"
            placeholder="Ism, maktab yoki yo‘nalish bo‘yicha qidirish..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <span className={`assignee-count ${selected.length ? "has" : ""}`}>
          {selected.length} tanlandi
        </span>
      </div>

      <div className="assignee-chips">
        {chips.map((chip) => {
          const allSelected = chip.ids.every((id) => selectedSet.has(id));
          return (
            <button
              type="button"
              key={chip.key}
              className={`filterchip ${allSelected ? "active" : ""}`}
              onClick={() => toggleChip(chip)}
            >
              {chip.label} <span>{chip.count}</span>
            </button>
          );
        })}
        {selected.length > 0 && (
          <button type="button" className="ghostbtn mini" onClick={() => onChange([])}>
            <Icon name="close" size={13} /> Tozalash
          </button>
        )}
      </div>

      {loading ? (
        <span className="muted">Ijrochilar yuklanmoqda...</span>
      ) : groups.length ? (
        <div className="assignee-groups">
          {groups.map((group) => {
            const open = searching || openGroups.has(group.key);
            const ids = group.items.map((person) => person.id);
            const selectedInGroup = ids.filter((id) => selectedSet.has(id)).length;
            const allSelected = selectedInGroup === ids.length && ids.length > 0;
            return (
              <div className="assignee-group" key={group.key}>
                <div className="assignee-grouphead">
                  <button
                    type="button"
                    className="assignee-grouptoggle"
                    onClick={() => toggleOpen(group.key)}
                    aria-expanded={open}
                  >
                    <Icon name={open ? "chevronDown" : "chevronRight"} size={14} />
                    <b>{group.title}</b>
                    <span className="assignee-groupmeta">
                      {selectedInGroup}/{ids.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="ghostbtn mini"
                    onClick={() => toggleGroup(group)}
                  >
                    {allSelected ? "Olib tashlash" : "Tanlash"}
                  </button>
                </div>
                {open && (
                  <div className="checklist">
                    {group.items.map((person) => {
                      const checked = selectedSet.has(person.id);
                      const meta =
                        [person.school, person.direction ? directionLabel(person.direction) : ""]
                          .filter(Boolean)
                          .join(" · ") || roleLabel(person.role);
                      return (
                        <label
                          key={person.id}
                          className={`checkitem ${checked ? "checked" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePerson(person.id)}
                          />
                          <Avatar name={person.full_name} size={26} />
                          <span>
                            <b>{person.full_name}</b>
                            <small>{meta}</small>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <span className="muted">Ijrochilar topilmadi.</span>
      )}
    </div>
  );
}
