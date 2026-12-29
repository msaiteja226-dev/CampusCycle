import { NavLink, useNavigate } from "react-router-dom";
import {
  Recycle,
  PlusCircle,
  ArrowLeftRight,
  History,
  ShieldCheck,
  User,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <Recycle size={22} />
          <span>CampusCycle</span>
        </NavLink>

        {user ? (
          <>
            <nav className="nav-links">
              <NavLink to="/" end className="nav-link">
                Browse
              </NavLink>
              {user.role === "student" && (
                <NavLink to="/listings/new" className="nav-link">
                  <PlusCircle size={16} />
                  Post Item
                </NavLink>
              )}
              <NavLink to="/requests" className="nav-link">
                <ArrowLeftRight size={16} />
                Requests
              </NavLink>
              <NavLink to="/transactions" className="nav-link">
                <History size={16} />
                History
              </NavLink>
              {(user.role === "moderator" || user.role === "admin") && (
                <NavLink to="/admin" className="nav-link">
                  <ShieldCheck size={16} />
                  Moderation
                </NavLink>
              )}
              <NavLink to="/profile" className="nav-link">
                <User size={16} />
                Profile
              </NavLink>
            </nav>

            <div className="nav-user">
              <span className="muted">
                {user.name} ({user.role})
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                <LogOut size={15} />
                Logout
              </button>
            </div>
          </>
        ) : (
          <nav className="nav-links">
            <NavLink to="/login" className="nav-link">
              Login
            </NavLink>
            <NavLink to="/register" className="nav-link">
              Register
            </NavLink>
          </nav>
        )}
      </div>
    </header>
  );
}
