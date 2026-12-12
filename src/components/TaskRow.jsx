import React from "react";
import { Icon } from "./Icon.jsx";
import { PriorityBadge, ReportLight, StatusBadge } from "./ui.jsx";
import { deadlineText, dueTone } from "../utils.js";

export function TaskRow({ task, onClick, showAssignee = true }) {
  const assignees = (task.assignees || [])
    .map((link) => link.user?.full_name)
    .filter(Boolean)
    .join(", ");
  const statusIcon =
    task.status === "approved"
      ? "check"
      : task.status === "cancelled"
        ? "close"
        : task.status === "submitted"
          ? "send"
          : task.status === "rework"
            ? "refresh"
            : "clock";

  return (
    <button
      type="button"
      className="taskrow"
      onClick={onClick}
      aria-label={`${task.title} — ${task.status}`}
    >
      <span className={`taskmark tone-${task.status}`}>
        <Icon name={statusIcon} size={15} />
      </span>
      <span className="taskmain">
        <span className="tasktitle">
          {task.title}
        </span>
        <span className="tasksub">
          {task.department?.name || "Bo‘limsiz"}
          {showAssignee && assignees ? ` · ${assignees}` : ""}
          {task.due_at || task.due_date ? (
            <em className={`duedate ${dueTone(task)}`}> · {deadlineText(task)}</em>
          ) : null}
        </span>
      </span>
      <span className="taskmeta">
        <ReportLight state={task.report_state} />
        <PriorityBadge priority={task.priority} />
        <StatusBadge status={task.status} />
        <Icon name="chevronRight" size={15} className="taskchev" />
      </span>
    </button>
  );
}
