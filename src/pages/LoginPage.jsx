import React, { useState } from "react";
import { useAuth } from "../auth";
import { Icon } from "../components/Icon.jsx";
import { Spinner } from "../components/ui.jsx";
import { unlockAudio } from "../sound";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Email va parolni kiriting.");
      return;
    }
    setError("");
    setLoading(true);
    unlockAudio();
    try {
      await login(email, password);
    } catch (err) {
      setError(err?.message || "Kirishda xatolik yuz berdi.");
      setLoading(false);
    }
  }

  return (
    <div className="login">
      <aside className="loginbrand">
        <div className="loginbrandtop">
          <div className="brandmark">T</div>
          <div className="brandname">
            Ta’lim<span>Ijro</span>
          </div>
        </div>
        <div className="loginpitch">
          <span className="eyebrow">MAKTAB BOSHQARUV PLATFORMASI</span>
          <h1>Topshiriqlar, rejalar va hisobotlar — yagona tizimda.</h1>
          <p>
            Maktab jamoasi uchun real vaqtda ishlaydigan boshqaruv muhiti:
            topshiriq bering, ijrosini kuzating, eslatmalarni ovozli
            bildirishnoma bilan oling.
          </p>
          <ul className="loginfacts">
            <li>
              <Icon name="tasks" size={18} />
              <span>Topshiriqlar va ijro nazorati</span>
            </li>
            <li>
              <Icon name="bellRing" size={18} />
              <span>Ovozli eslatmalar</span>
            </li>
            <li>
              <Icon name="chart" size={18} />
              <span>Real hisobotlar va tahlil</span>
            </li>
            <li>
              <Icon name="shield" size={18} />
              <span>Rolga asoslangan xavfsiz kirish</span>
            </li>
          </ul>
        </div>
        <p className="loginfoot">© {new Date().getFullYear()} Ta’limIjro</p>
      </aside>

      <main className="loginmain">
        <div className="logincard">
          <div className="loginmobilebrand">
            <div className="brandmark">T</div>
            <div className="brandname">
              Ta’lim<span>Ijro</span>
            </div>
          </div>
          <h2>Kabinetga kirish</h2>
          <p className="loginsub">
            Hisobingiz tuman administratori tomonidan yaratiladi. Ro‘yxatdan
            o‘tish talab qilinmaydi.
          </p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="formrow">
              <label htmlFor="login-email">Email</label>
              <div className={`inputwrap ${error ? "haserror" : ""}`}>
                <Icon name="mail" size={17} />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  placeholder="ism@maktab.uz"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                  autoFocus
                />
              </div>
            </div>

            <div className="formrow">
              <label htmlFor="login-password">Parol</label>
              <div className={`inputwrap ${error ? "haserror" : ""}`}>
                <Icon name="lock" size={17} />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Parolingiz"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                />
                <button
                  type="button"
                  className="inputeye"
                  aria-label={showPassword ? "Parolni yashirish" : "Parolni ko‘rsatish"}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  <Icon name={showPassword ? "eyeOff" : "eye"} size={17} />
                </button>
              </div>
            </div>

            {error && (
              <div className="loginerror" role="alert">
                <Icon name="alert" size={16} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="primary loginbtn" disabled={loading}>
              {loading ? <Spinner size={17} /> : <Icon name="login" size={17} />}
              {loading ? "Kirilmoqda..." : "Kirish"}
            </button>
          </form>

          <p className="loginnote">
            <Icon name="shield" size={14} />
            Parolingizni hech kim bilan bo‘lishmang.
          </p>
        </div>
      </main>
    </div>
  );
}
