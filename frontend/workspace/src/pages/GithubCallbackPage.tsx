import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

export function GithubCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const code = params.get("code");
    if (!code) {
      navigate("/login", { replace: true });
      return;
    }
    navigate("/overview", { replace: true });
  }, [params, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-brass border-t-transparent" />
    </div>
  );
}
