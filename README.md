# Zendesk → Azure DevOps CAB + Linear bridge

Azure Function (Node.js, v4 programming model) that receives a Zendesk
webhook on ticket creation, creates a CAB work item in Azure DevOps, creates
a linked ticket in Linear, and writes both links back onto the Zendesk
ticket as an internal note.

## Project layout

```
src/
  index.js              entry point - registers the function
  functions/
    zendeskWebhook.js    the HTTP-triggered handler (orchestration)
  templates.js           <-- field mapping / template logic, edit this for changes
  azureDevOpsClient.js   Azure DevOps work item creation
  linearClient.js        Linear issue creation (GraphQL)
  zendeskClient.js       writes the result back to Zendesk
  verifySignature.js     HMAC verification of incoming Zendesk webhooks
host.json
package.json
local.settings.json      local-only secrets, DO NOT commit this file
```

## 1. Local setup

```bash
npm install
npm install -g azure-functions-core-tools@4
func start
```

Fill in `local.settings.json` with your real values (see template in the
file) before running locally. This file should be in `.gitignore`.

## 2. Required credentials

| Variable              | Where to get it                                                   |
|------------------------|---------------------------------------------------------------------|
| ZENDESK_WEBHOOK_SECRET | Shown when you create the webhook in Zendesk Admin Center           |
| ADO_PAT                | Azure DevOps → User Settings → Personal Access Tokens (Work Items: Read & Write) |
| LINEAR_API_KEY         | Linear → Settings → API → Personal API keys                         |
| ZENDESK_API_TOKEN      | Zendesk Admin Center → Apps and integrations → APIs                 |

Store these as **Application Settings** on the Function App in Azure (or
better, reference them from **Azure Key Vault**) — never hardcode them.

## 3. Deploy to Azure

```bash
az login
az group create -n zendesk-cab-linear-rg -l eastus
az storage account create -n zendeskcablinearsa -g zendesk-cab-linear-rg -l eastus --sku Standard_LRS
az functionapp create \
  --consumption-plan-location eastus \
  --runtime node \
  --runtime-version 20 \
  --functions-version 4 \
  --name zendesk-cab-linear \
  --storage-account zendeskcablinearsa \
  --resource-group zendesk-cab-linear-rg

func azure functionapp publish zendesk-cab-linear
```

Then set the application settings (repeat for each variable):

```bash
az functionapp config appsettings set \
  --name zendesk-cab-linear \
  --resource-group zendesk-cab-linear-rg \
  --settings ZENDESK_WEBHOOK_SECRET="..." ADO_PAT="..." LINEAR_API_KEY="..." ZENDESK_API_TOKEN="..."
```

Your function's public URL will be:
```
https://zendesk-cab-linear.azurewebsites.net/api/zendeskWebhook?code=<function-key>
```
Grab the function key from the portal (Function App → Functions → zendeskWebhook → Function Keys).

## 4. Configure Zendesk

**Webhook** (Admin Center → Apps and integrations → Webhooks → Create webhook):
- Endpoint URL: the Azure Function URL above (including `?code=...`)
- Request method: POST
- Request format: JSON
- Authentication: none needed here since the signing secret + function key already secure it

**Trigger** (Admin Center → Business rules → Triggers → Add trigger):
- Condition: Ticket is Created, Tags contains `needs_cab` (adjust to your tagging convention)
- Action: Notify webhook → select the webhook above
- JSON body:
```json
{
  "ticket_id": "{{ticket.id}}",
  "subject": "{{ticket.title}}",
  "description": "{{ticket.description}}",
  "priority": "{{ticket.priority}}",
  "requester_email": "{{ticket.requester.email}}",
  "tags": "{{ticket.tags}}"
}
```

## 5. Editing the templates

All field mapping logic lives in `src/templates.js`. Change the
`buildCabWorkItemPatch` and `buildLinearIssueInput` functions there when
your CAB form fields or Linear ticket format change — nothing else needs
touching.

## 6. Monitoring

Application Insights is wired up automatically via `host.json`. Use it to
see logs and failures per execution, and to set up an alert (e.g. email)
if any invocation fails — useful given this is a change-management process.
