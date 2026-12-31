/**
 * Creates the legacy Databases resources used by Wellnex's existing client.
 * Uses only Node's built-in fetch. Does not create or delete user documents.
 */
export async function provisionAppwrite({
  endpoint, projectId, apiKey, fetchImpl = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log = () => {},
}) {
  if (!endpoint || !projectId || !apiKey) {
    throw new Error("Set the Appwrite endpoint, project ID, and server API key.");
  }
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.username || url.password ||
      url.search || url.hash || !url.pathname.endsWith("/v1")) {
    throw new Error("Use the HTTPS API endpoint ending in /v1 from your Appwrite Console.");
  }
  const databaseId = "wellnex";
  const userId = { key: "userId", type: "string", size: 36 };
  const schemas = [
    { id: "routines", fields: [
      userId, { key: "name", type: "string", size: 128 },
      { key: "exercises", type: "string", size: 8000 },
    ] },
    { id: "calendar", fields: [
      userId, { key: "date", type: "string", size: 10 },
      { key: "streak", type: "integer", min: 0 },
      { key: "rest", type: "integer", min: 0 },
    ] },
    { id: "measurements", fields: [
      userId, ...["Weight", "Height", "Chest", "Waist", "Hips"].map(
        (key) => ({ key, type: "double", route: "float", min: 0 })
      ),
    ] },
    { id: "chat_sessions", fields: [
      userId, { key: "sessionId", type: "string", size: 36 },
      { key: "messages", type: "string", size: 8000 },
      { key: "createdAt", type: "string", size: 32 },
    ] },
  ];
  async function request(path, method = "GET", body) {
    const response = await fetchImpl(endpoint + path, {
      method, redirect: "error", signal: AbortSignal.timeout(30000),
      headers: {
        "Content-Type": "application/json",
        "X-Appwrite-Project": projectId,
        "X-Appwrite-Key": apiKey,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    if (!response.ok) {
      const detail = [data.type, data.message]
        .filter((value) => typeof value === "string")
        .join(" - ")
        .split(apiKey).join("[REDACTED]");
      const error = new Error(`Appwrite ${response.status} during ${method} ${path}. ${detail || "No error details returned."}`);
      error.status = response.status;
      throw error;
    }
    return data;
  }
  async function ensure(path, body, resourcePath) {
    try {
      return await request(resourcePath);
    } catch (error) {
      if (error.status !== 404) throw error;
    }
    try {
      await request(path, "POST", body);
    } catch (error) {
      if (error.status !== 409) throw error;
    }
    return request(resourcePath);
  }
  async function waitFor(path) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const resource = await request(path);
      if (resource.status === "available") return resource;
      if (["failed", "stuck", "deleting"].includes(resource.status)) {
        throw new Error(`Resource is ${resource.status} at ${path}. Check the Appwrite Console.`);
      }
      await sleep(1000);
    }
    throw new Error(`Timed out waiting for ${path}. Retry setup after checking the Console.`);
  }
  const database = await ensure("/databases",
    { databaseId, name: "Wellnex", enabled: true },
    "/databases/" + databaseId);
  if (database.enabled !== true) throw new Error("The wellnex database is disabled.");
  for (const schema of schemas) {
    const path = `/databases/${databaseId}/collections/${schema.id}`;
    const permissions = ['create("users")'];
    const collection = await ensure(`/databases/${databaseId}/collections`, {
      collectionId: schema.id, name: schema.id, permissions,
      documentSecurity: true, enabled: true,
    }, path);
    if (collection.documentSecurity !== true || collection.enabled !== true ||
        JSON.stringify([...(collection.$permissions || [])].sort()) !== JSON.stringify(permissions)) {
      throw new Error(`Existing collection ${schema.id} has different permissions or settings. Review it in the Console before rerunning.`);
    }
    for (const field of schema.fields) {
      const { type, route, ...attribute } = field;
      const attributePath = path + "/attributes/" + field.key;
      await ensure(path + "/attributes/" + (route || type),
        { ...attribute, required: true, array: false }, attributePath);
      const actual = await waitFor(attributePath);
      if (actual.type !== type || actual.required !== true || actual.array === true ||
          (field.size !== undefined && actual.size < field.size) ||
          (field.min !== undefined && actual.min !== field.min)) {
        throw new Error(`Existing attribute ${schema.id}.${field.key} does not match the expected schema.`);
      }
    }
    const indexPath = path + "/indexes/userId";
    await ensure(path + "/indexes", {
      key: "userId", type: "key", attributes: ["userId"], orders: ["ASC"],
    }, indexPath);
    const index = await waitFor(indexPath);
    if (index.type !== "key" || JSON.stringify(index.attributes) !== '["userId"]') {
      throw new Error(`Existing userId index in ${schema.id} has a different definition.`);
    }
    log("Ready: " + schema.id);
  }
  return { databaseId, collections: schemas.map((schema) => schema.id) };
}
