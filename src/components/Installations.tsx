import { InstallationsType } from "equation-connect";
import { useContext, useEffect, useState } from "react";

import { UserContext } from "../context/provider";
import Installation from "./Installation";

const Installations = () => {
  const [installations, setInstallations] = useState<InstallationsType | null>(
    null,
  );
  const { client, user } = useContext(UserContext);

  useEffect(() => {
    if (!client) return;
    let active = true;
    client.getInstallations(user.uid).then((data) => {
      if (active) setInstallations(data);
    }, console.error);
    return () => {
      active = false;
    };
  }, [client, user.uid]);

  return (
    <div>
      {installations &&
        Object.keys(installations).map((key) => (
          <Installation key={key} id={key} installation={installations[key]} />
        ))}
    </div>
  );
};

export default Installations;
