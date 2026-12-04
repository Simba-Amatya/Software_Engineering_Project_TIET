import { useAuth } from "@/contexts/AuthContext";

export function useAuthActions() {
  const { login, register, logout } = useAuth();

  return {
    signIn: login,
    signUp: register,
    signOut: logout,
  };
}

export function useCurrentUser() {
  const { user, isLoading, isAuthenticated } = useAuth();

  return {
    user,
    isLoading,
    isAuthenticated,
  };
}