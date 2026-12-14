import { InstallationType } from "equation-connect";
import { FC } from "react";

import ZonesOverview from "./ZonesOverview";

interface InstallationProps {
  id: string;
  installation: InstallationType;
}

const Installation: FC<InstallationProps> = ({ id, installation }) => {
  const { name, location, zones } = installation;

  return (
    <section className="mb-10">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-fg">{name}</h1>
        <p className="mt-1 text-sm text-fg-muted">{location}</p>
      </div>

      <ZonesOverview installationId={id} zones={zones} />
    </section>
  );
};

export default Installation;
