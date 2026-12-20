import { verifyDevice, type DeviceIdentity } from "@/lib/device";

export type DriverDevice = DeviceIdentity & { driver_id: string; taxi_id: string };
export type PassengerDevice = DeviceIdentity & { passenger_id: string };

export async function driverDevice(req: Request): Promise<DriverDevice | null> {
  const d = await verifyDevice(req);
  return d && d.kind === "driver" && d.driver_id && d.taxi_id ? (d as DriverDevice) : null;
}

export async function passengerDevice(req: Request): Promise<PassengerDevice | null> {
  const d = await verifyDevice(req);
  return d && d.kind === "passenger" && d.passenger_id ? (d as PassengerDevice) : null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
