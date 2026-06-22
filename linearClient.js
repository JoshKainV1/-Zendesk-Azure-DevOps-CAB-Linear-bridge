const { GraphQLClient, gql } = require("graphql-request");

const ISSUE_CREATE_MUTATION = gql`
  mutation IssueCreate($input: IssueCreateInput!) {
    issueCreate(input: $input) {
      success
      issue {
        id
        identifier
        url
      }
    }
  }
`;

async function createLinearIssue({ apiKey, input }) {
  const client = new GraphQLClient("https://api.linear.app/graphql", {
    headers: {
      Authorization: apiKey,
    },
  });

  const result = await client.request(ISSUE_CREATE_MUTATION, { input });

  if (!result.issueCreate.success) {
    throw new Error("Linear issueCreate returned success: false");
  }

  return result.issueCreate.issue; // { id, identifier, url }
}

module.exports = { createLinearIssue };
