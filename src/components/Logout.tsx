import { useContext } from "react";

import { UserContext } from "../context/provider";

const Logout = () => {
  const { authBusy, signOut } = useContext(UserContext);

  return (
    <button
      type="button"
      disabled={authBusy}
      onClick={() => signOut().catch(console.error)}
      className="text-sm text-fg-muted hover:text-fg"
    >
      Logout
    </button>
  );
};

export default Logout;
