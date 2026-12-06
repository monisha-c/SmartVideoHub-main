export const TOKEN_KEY = "videoverse_token";
export const ROLE_KEY = "videoverse_role";
export const NAME_KEY = "videoverse_name";

export function saveAuth(
  token: string,
  role: string,
  fullName: string
) {
  localStorage.setItem(
    TOKEN_KEY,
    token
  );

  localStorage.setItem(
    ROLE_KEY,
    role
  );

  localStorage.setItem(
    NAME_KEY,
    fullName
  );

  // Notify components in this tab that the signed-in role has changed.
  window.dispatchEvent(new Event("videoverse-auth-change"));
}

export function getToken() {
  return localStorage.getItem(
    TOKEN_KEY
  );
}

export function getRole() {
  return localStorage.getItem(
    ROLE_KEY
  );
}

export function getName() {
  return localStorage.getItem(
    NAME_KEY
  );
}

export function logout() {
  localStorage.removeItem(
    TOKEN_KEY
  );

  localStorage.removeItem(
    ROLE_KEY
  );

  localStorage.removeItem(
    NAME_KEY
  );

  window.dispatchEvent(new Event("videoverse-auth-change"));
}