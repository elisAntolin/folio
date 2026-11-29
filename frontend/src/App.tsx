import SharedPage from "./pages/SharedPage/SharedPage";
import { useEffect, useState } from "react";
import { Routes, Route, useLocation, useNavigate } from "react-router";
import { reportApiError, restoreSession } from "./api";
import { loadThemePreference } from "./settings";
import { loadCategories } from "./categories";
import HomePage from "./pages/HomePage/HomePage";
import EditorPage from "./pages/EditorPage/EditorPage";
import AuthPage from "./pages/AuthPage/AuthPage";

function App() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState("");
  const [ready, setReady] = useState(false);
  const protectedPage = pathname === "/" || pathname.startsWith("/pages/");

  useEffect(() => {
    function showError(event: Event) {
      setErrorMessage((event as CustomEvent<string>).detail);
    }
    window.addEventListener("folio-api-error", showError);
    return () => window.removeEventListener("folio-api-error", showError);
  }, []);

  useEffect(() => {
    if (!protectedPage) return;
    let active = true;
    void restoreSession().then(async (session) => {
      if (!active) return;
      if (!session) {
        setReady(false);
        navigate("/login", { replace: true });
        return;
      }
      await Promise.all([
        loadThemePreference().catch(reportApiError),
        loadCategories().catch(reportApiError),
      ]);
      if (active) setReady(true);
    }).catch(reportApiError);
    return () => { active = false; };
  }, [navigate, protectedPage]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  return (
    <>
    {errorMessage && <div role="alert" className="api-error-notice">
      <span>{errorMessage}</span>
      <button type="button" aria-label="Fechar mensagem" onClick={() => setErrorMessage("")}>×</button>
    </div>}
    <Routes>
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/cadastro" element={<AuthPage key="signup" mode="signup" />} />
      <Route path="/recuperar-senha" element={<AuthPage key="recovery" mode="recovery" />} />
      <Route path="/" element={ready ? <HomePage /> : null} />
      <Route path="/shared/:token" element={<SharedPage key={pathname} />} />
      <Route path="/pages/:id" element={ready ? <EditorPage /> : null} />
    </Routes>
    </>
  );
}

export default App;
