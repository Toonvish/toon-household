/** The contracts module through the real app (ADR 0022): contracts, devices, maintenance, photos, and who may see them. */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  CONTRACT_LIMITS,
  type Contract,
  type ContractDevice,
  ContractDeviceSchema,
  type ContractOverviewResponse,
  ContractOverviewResponseSchema,
  type ContractPhoto,
  ContractPhotoSchema,
  ContractSchema,
} from "@toon/shared";
import { getTableName } from "drizzle-orm";
import { Database } from "../src/db/database.ts";
import { db } from "../src/db/client.ts";
import { contractsModule } from "../src/modules/contracts/index.ts";
import { contractsPhotos, contractsTables } from "../src/modules/contracts/schema.ts";
import { runMigrations } from "./support/bridges/migrate.ts";
import { runTest } from "./support/effect.ts";
import { removeUpload } from "./support/files.ts";
import { addMember, call, createPlainHousehold, createUser } from "./support/finance-harness.ts";
import {
  type ModuleSide,
  expectWire,
  issues,
  moduleSide,
  pngForm,
  refusal,
  sweepForeignIds,
} from "./support/module-harness.ts";

const NEW_CONTRACT = {
  name: "Glasfaser",
  provider: "Stadtnetz",
  category: "internet",
  amountCents: 3995,
  interval: "monthly",
  termEnd: "2027-01-31",
  noticeValue: 1,
  noticeUnit: "months",
  renewalMonths: 12,
};
const NEW_DEVICE = { name: "Waschmaschine", category: "appliance", purchasedOn: "2025-09-23", warrantyMonths: 24 };
const NEW_JOB = { title: "Flusensieb", intervalMonths: 3, nextDueOn: "2027-02-01" };

const stored: string[] = [];
const fileOf = (photo: ContractPhoto) => new URL(photo.url, "http://x").pathname.split("/").at(-1) ?? "";

async function upload(side: ModuleSide, path: string): Promise<Response> {
  const { app } = await import("../src/index.ts");
  const response = await app.request(`/api/households/${side.householdId}/contracts${path}`, {
    method: "POST",
    headers: { Cookie: side.owner.cookie },
    body: pngForm(),
  });
  if (response.status === 201) stored.push(fileOf((await response.clone().json()) as ContractPhoto));
  return response;
}

let side: ModuleSide;
const overview = () => side.ok<ContractOverviewResponse>(200, "GET", "/overview");

beforeAll(async () => {
  await runMigrations(db);
  side = await moduleSide("contracts", "vera");
});
afterAll(async () => {
  for (const file of stored) await removeUpload(file);
});

describe("the module", () => {
  test("its tables are prefixed and it has no setup, member or background hook", () => {
    expect(contractsModule.id).toBe("contracts");
    for (const table of Object.values(contractsTables)) expect(getTableName(table)).toStartWith("contracts_");
    for (const hook of [
      "onEnable",
      "onHouseholdCreated",
      "onMemberRemoving",
      "start",
      "userApi",
      "publicApi",
    ] as const) {
      expect(contractsModule[hook]).toBeUndefined();
    }
  });

  test("no cookie 401, not a member 403, module off 404", async () => {
    const stranger = await createUser("fremd");
    const plain = await createPlainHousehold(stranger, "Ohne Verträge");
    const path = `/api/households/${side.householdId}/contracts/overview`;
    expect((await call(path)).status).toBe(401);
    expect((await call(path, { cookie: stranger.cookie })).status).toBe(403);
    expect(
      await refusal(await call(`/api/households/${plain}/contracts/overview`, { cookie: stranger.cookie })),
    ).toEqual([404, "module_disabled"]);
  });
});

describe("contracts", () => {
  test("create, list by name, change one field, cancel, take it back, delete", async () => {
    const created = await side.ok<Contract>(201, "POST", "/contracts", NEW_CONTRACT);
    expectWire(ContractSchema, created);
    expect(created).toMatchObject({ ...NEW_CONTRACT, customerNumber: null, endsOn: null, notes: null, photos: [] });
    const other = await side.ok<Contract>(201, "POST", "/contracts", { ...NEW_CONTRACT, name: "Abo", provider: "" });
    expect(other.provider).toBeNull();
    expect((await overview()).contracts.map((contract) => contract.name)).toEqual(["Abo", "Glasfaser"]);

    const renamed = await side.ok<Contract>(200, "PATCH", `/contracts/${created.id}`, { name: "Glasfaser 500" });
    expect(renamed).toMatchObject({ name: "Glasfaser 500", provider: "Stadtnetz", amountCents: 3995 });
    const cancelled = await side.ok<Contract>(200, "PATCH", `/contracts/${created.id}`, { endsOn: "2027-01-31" });
    expect(cancelled).toMatchObject({ endsOn: "2027-01-31", name: "Glasfaser 500" });
    expect((await side.ok<Contract>(200, "PATCH", `/contracts/${created.id}`, { endsOn: null })).endsOn).toBeNull();
    expect(
      (await side.ok<Contract>(200, "PATCH", `/contracts/${created.id}`, { amountCents: null })).amountCents,
    ).toBeNull();

    await side.ok(204, "DELETE", `/contracts/${other.id}`);
    expect(await refusal(await side.send("DELETE", `/contracts/${other.id}`))).toEqual([404, "not_found"]);
  });

  test("a wrong date and a negative price are named at their fields", async () => {
    const response = await side.send("POST", "/contracts", { ...NEW_CONTRACT, termEnd: "2027-02-30", amountCents: -1 });
    expect((await issues(response)).sort()).toEqual([
      ["amountCents", "server.zod.too_small.number"],
      ["termEnd", "server.contracts.invalidDate"],
    ]);
  });

  test("a plain member may write too", async () => {
    const member = await createUser("mia");
    await addMember(side.owner, side.householdId, member);
    expect((await side.send("POST", "/contracts", { ...NEW_CONTRACT, name: "Strom" }, member.cookie)).status).toBe(201);
  });
});

describe("devices and maintenance", () => {
  test("a device with its jobs: done moves the date, the jobs come by date", async () => {
    const device = await side.ok<ContractDevice>(201, "POST", "/devices", NEW_DEVICE);
    expectWire(ContractDeviceSchema, device);
    expect(device).toMatchObject({ ...NEW_DEVICE, maintenance: [], photos: [], location: null });

    await side.ok(201, "POST", `/devices/${device.id}/maintenance`, NEW_JOB);
    const two = await side.ok<ContractDevice>(201, "POST", `/devices/${device.id}/maintenance`, {
      ...NEW_JOB,
      title: "Schlauch",
      nextDueOn: "2027-01-01",
    });
    expectWire(ContractDeviceSchema, two);
    expect(two.maintenance.map((job) => job.title)).toEqual(["Schlauch", "Flusensieb"]);

    const job = two.maintenance[1]!;
    const done = await side.ok<ContractDevice>(200, "PATCH", `/devices/${device.id}/maintenance/${job.id}`, {
      lastDoneOn: "2026-12-23",
      nextDueOn: "2027-03-23",
    });
    expect(done.maintenance.find(({ id }) => id === job.id)).toEqual({
      ...job,
      lastDoneOn: "2026-12-23",
      nextDueOn: "2027-03-23",
    });
    await side.ok(204, "DELETE", `/devices/${device.id}/maintenance/${job.id}`);
    const moved = await side.ok<ContractDevice>(200, "PATCH", `/devices/${device.id}`, { location: "Keller" });
    expect(moved.maintenance.map(({ title }) => title)).toEqual(["Schlauch"]);
    expect(moved).toMatchObject({ location: "Keller", warrantyMonths: 24 });

    await side.ok(204, "DELETE", `/devices/${device.id}`);
    expect((await overview()).devices).toEqual([]);
  });

  test("a job belongs to its device: another device's id is 404", async () => {
    const [a, b] = [
      await side.ok<ContractDevice>(201, "POST", "/devices", NEW_DEVICE),
      await side.ok<ContractDevice>(201, "POST", "/devices", { ...NEW_DEVICE, name: "Trockner" }),
    ];
    const { maintenance } = await side.ok<ContractDevice>(201, "POST", `/devices/${a.id}/maintenance`, NEW_JOB);
    const path = `/devices/${b.id}/maintenance/${maintenance[0]!.id}`;
    expect(await refusal(await side.send("PATCH", path, { title: "x" }))).toEqual([404, "not_found"]);
    expect(await refusal(await side.send("DELETE", path))).toEqual([404, "not_found"]);
  });
});

describe("photos", () => {
  test("a signed picture on the contract and on the device; the rows are what uploads:gc keeps", async () => {
    const contract = await side.ok<Contract>(201, "POST", "/contracts", { ...NEW_CONTRACT, name: "Hausrat" });
    const response = await upload(side, `/contracts/${contract.id}/photos`);
    expect(response.status).toBe(201);
    const photo = (await response.json()) as ContractPhoto;
    expectWire(ContractPhotoSchema, photo);
    expect(photo.url).toContain("sig=");
    expect((await call(photo.url.replace(/^https?:\/\/[^/]+/, ""))).status).toBe(200);
    const stored = (await overview()).contracts.find(({ id }) => id === contract.id)?.photos;
    expect(stored?.map(({ id }) => id)).toEqual([photo.id]);

    const references = await runTest(contractsModule.uploadReferences!());
    expect(references).toContain(`/uploads/${fileOf(photo)}`);

    await side.ok(204, "DELETE", `/contracts/${contract.id}/photos/${photo.id}`);
    expect(await runTest(contractsModule.uploadReferences!())).not.toContain(`/uploads/${fileOf(photo)}`);
  });

  test(`photo ${CONTRACT_LIMITS.photosMax + 1} is refused, and a body without a file is a 400`, async () => {
    const device = await side.ok<ContractDevice>(201, "POST", "/devices", { ...NEW_DEVICE, name: "Heizung" });
    await runTest(
      Database.use((database) =>
        database.use((tx) =>
          tx.insert(contractsPhotos).values(
            Array.from({ length: CONTRACT_LIMITS.photosMax }, (_, index) => ({
              id: crypto.randomUUID(),
              householdId: side.householdId,
              deviceId: device.id,
              contractId: null,
              url: `/uploads/none-${index}.png`,
              createdAt: index,
            })),
          ),
        ),
      ),
    );
    expect(await refusal(await upload(side, `/devices/${device.id}/photos`))).toEqual([409, "contracts_photo_limit"]);
    expect((await side.send("POST", `/devices/${device.id}/photos`, {})).status).toBe(400);
  });
});

test("no route reaches another household's contracts, devices, jobs or photos", async () => {
  const other = await moduleSide("contracts", "otto");
  const contract = await other.ok<Contract>(201, "POST", "/contracts", NEW_CONTRACT);
  const device = await other.ok<ContractDevice>(201, "POST", "/devices", NEW_DEVICE);
  const { maintenance } = await other.ok<ContractDevice>(201, "POST", `/devices/${device.id}/maintenance`, NEW_JOB);
  const photo = (await (await upload(other, `/contracts/${contract.id}/photos`)).json()) as ContractPhoto;
  const before = await other.ok<ContractOverviewResponse>(200, "GET", "/overview");
  expectWire(ContractOverviewResponseSchema, before);

  const probed = await sweepForeignIds(
    "contracts",
    side,
    { contractId: contract.id, deviceId: device.id, maintenanceId: maintenance[0]!.id, photoId: photo.id },
    {
      "PATCH /contracts/:contractId": { name: "x" },
      "PATCH /devices/:deviceId": { name: "x" },
      "POST /devices/:deviceId/maintenance": NEW_JOB,
      "PATCH /devices/:deviceId/maintenance/:maintenanceId": { title: "x" },
    },
  );
  expect(probed).toBe(11);
  expect(await other.ok<ContractOverviewResponse>(200, "GET", "/overview")).toMatchObject({
    contracts: [{ name: "Glasfaser", photos: [{ id: photo.id }] }],
    devices: [{ name: "Waschmaschine", maintenance }],
  });
});

test("the demo data is written once", async () => {
  const demo = await moduleSide("contracts", "dora");
  const context = { householdId: demo.householdId, userId: demo.owner.id, demoPassword: "demo1234" };
  await runTest(contractsModule.seedDemo!(context));
  const first = await demo.ok<ContractOverviewResponse>(200, "GET", "/overview");
  expect(first.contracts.length).toBeGreaterThan(2);
  expect(first.devices.length).toBeGreaterThan(1);
  await runTest(contractsModule.seedDemo!(context));
  expect((await demo.ok<ContractOverviewResponse>(200, "GET", "/overview")).contracts).toHaveLength(
    first.contracts.length,
  );
});
