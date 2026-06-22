const azdev = require("azure-devops-node-api");

async function createCabWorkItem({ orgUrl, project, pat, workItemType, patchDocument }) {
  const authHandler = azdev.getPersonalAccessTokenHandler(pat);
  const connection = new azdev.WebApi(orgUrl, authHandler);
  const witApi = await connection.getWorkItemTrackingApi();

  const workItem = await witApi.createWorkItem(
    null, // customHeaders
    patchDocument,
    project,
    workItemType
  );

  return {
    id: workItem.id,
    url: `${orgUrl}/${encodeURIComponent(project)}/_workitems/edit/${workItem.id}`,
  };
}

module.exports = { createCabWorkItem };
