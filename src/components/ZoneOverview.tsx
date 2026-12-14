import { Client, DeviceStatus, ZoneOverviewType } from "equation-connect";
import { Pencil } from "lucide-react";
import { FC, FormEvent, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { UserContext } from "../context/provider";
import Preset from "./Preset";

interface ZoneOverviewProps {
  installationId: string;
  zone: ZoneOverviewType;
  zoneId?: string;
}

const ZoneOverview: FC<ZoneOverviewProps> = ({
  installationId,
  zone,
  zoneId = zone.id,
}) => {
  const { client } = useContext(UserContext);
  const [statusState, setStatusState] = useState(DeviceStatus.Comfort);
  const [powerState, setPowerState] = useState(false);
  const { name, temp, power, status } = zone;
  const devices = Object.keys(zone.devices || {});

  const onPreset = (newStatus: DeviceStatus) => {
    if (!client) return;
    client
      .setZonePreset(installationId, zoneId, newStatus)
      .catch(console.error);
    setStatusState(newStatus);
    setPowerState(true);
  };

  const onPowerOff = () => {
    if (!client) return;
    client.setZonePowerOff(installationId, zoneId).catch(console.error);
    setPowerState(false);
  };

  useEffect(() => {
    setPowerState(power);
    setStatusState(status);
  }, [power, status]);

  return (
    <div className="mb-8">
      <ZoneHeading
        key={`${installationId}/${zoneId}`}
        client={client}
        installationId={installationId}
        zoneId={zoneId}
        name={name ?? ""}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {devices.map((deviceId) => (
          <Link
            key={deviceId}
            to={`/devices/${deviceId}`}
            className="group cursor-pointer rounded-2xl border border-edge bg-card p-5 no-underline transition hover:border-edge-strong hover:shadow-md"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-fg-muted">
                {deviceId}
              </span>
              <StatusBadge power={powerState} status={statusState} />
            </div>
            <div className="flex items-end justify-between">
              <div>
                {powerState ? (
                  <>
                    <span className="text-4xl font-light text-fg">{temp}</span>
                    <span className="text-lg text-fg-subtle">°C</span>
                  </>
                ) : (
                  <>
                    <span className="text-4xl font-light text-fg-disabled">
                      —
                    </span>
                    <span className="text-lg text-fg-disabled">°C</span>
                  </>
                )}
              </div>
              <div onClick={(e) => e.preventDefault()}>
                <Preset
                  name={`options-${zoneId}`}
                  status={statusState}
                  onPreset={onPreset}
                  power={powerState}
                  onPowerOff={onPowerOff}
                />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

interface ZoneHeadingProps {
  client: Client | null;
  installationId: string;
  zoneId: string;
  name: string;
}

const ZoneHeading = ({
  client,
  installationId,
  zoneId,
  name,
}: ZoneHeadingProps) => {
  const [savedName, setSavedName] = useState(name);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savePending = useRef(false);
  const displayedName = savedName.trim() || "Unnamed zone";
  const nextName = draftName?.trim() ?? "";
  const canSave = nextName !== "" && nextName !== savedName;

  useEffect(() => {
    setSavedName(name);
  }, [name]);

  const onSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client || !canSave || savePending.current) return;

    savePending.current = true;
    setIsSaving(true);
    setError(null);
    try {
      await client.updateZone(installationId, zoneId, { name: nextName });
      setSavedName(nextName);
      setDraftName(null);
    } catch (reason) {
      const permissionDenied =
        reason instanceof Error &&
        "code" in reason &&
        reason.code === "PERMISSION_DENIED";
      setError(
        permissionDenied
          ? "You don’t have permission to rename this zone."
          : "Could not rename this zone. Try again.",
      );
    } finally {
      savePending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-x-2">
        <h2 className="min-w-0 wrap-anywhere text-sm font-medium uppercase tracking-wider text-fg-subtle">
          {displayedName}
        </h2>
        {client && draftName === null && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-fg-muted hover:bg-inset hover:text-fg"
            aria-label={`Rename zone ${displayedName}`}
            onClick={() => {
              setDraftName(savedName);
              setError(null);
            }}
          >
            <Pencil aria-hidden="true" className="h-3 w-3" />
            Rename
          </button>
        )}
      </div>
      {draftName !== null && (
        <form className="mt-2" onSubmit={onSave}>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label="Zone name"
              className="h-9 w-full rounded-lg border border-edge bg-input px-3 text-sm text-fg outline-none focus:border-edge-focus sm:w-56"
              autoFocus
              disabled={isSaving}
              value={draftName}
              onChange={(event) => {
                setDraftName(event.target.value);
                setError(null);
              }}
            />
            <button
              type="submit"
              className="h-9 rounded-lg bg-btn px-3 text-sm font-medium text-btn-fg hover:bg-btn-hover disabled:opacity-50"
              disabled={!client || !canSave || isSaving}
            >
              {isSaving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className="h-9 rounded-lg border border-edge px-3 text-sm text-fg-muted hover:border-edge-strong hover:text-fg disabled:opacity-50"
              disabled={isSaving}
              onClick={() => setDraftName(null)}
            >
              Cancel
            </button>
          </div>
          {error && (
            <p className="mt-2 text-sm text-red-500" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
};

const StatusBadge: FC<{ power: boolean; status: DeviceStatus }> = ({
  power,
  status,
}) => {
  if (!power) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-0.5 text-xs font-medium text-fg-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-fg-subtle" />
        Off
      </span>
    );
  }
  const colorMap: Record<string, string> = {
    [DeviceStatus.Ice]:
      "bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400",
    [DeviceStatus.Eco]:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
    [DeviceStatus.Comfort]:
      "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  };
  const dotMap: Record<string, string> = {
    [DeviceStatus.Ice]: "bg-sky-500",
    [DeviceStatus.Eco]: "bg-emerald-500",
    [DeviceStatus.Comfort]: "bg-amber-500",
  };
  const labelMap: Record<string, string> = {
    [DeviceStatus.Ice]: "Ice",
    [DeviceStatus.Eco]: "Eco",
    [DeviceStatus.Comfort]: "Comfort",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${colorMap[status] || ""}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotMap[status] || ""}`} />
      {labelMap[status] || status}
    </span>
  );
};

export default ZoneOverview;
