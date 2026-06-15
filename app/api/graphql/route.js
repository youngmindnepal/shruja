// app/api/graphql/route.js
import { createYoga, createSchema } from 'graphql-yoga';
import { typeDefs } from '@/lib/graphql/schema';
import { resolvers } from '@/lib/graphql/resolvers';
import { createContext } from '@/lib/graphql/context';

const schema = createSchema({ typeDefs, resolvers });

const yoga = createYoga({
  schema,
  context: createContext,
  graphqlEndpoint: '/api/graphql',
  graphiql: false,
});

// Handle GET request
export async function GET(request) {
  const response = await yoga.handleRequest(request, {});
  return new Response(response.body, {
    status: response.status,
    headers: response.headers,
  });
}

// Handle POST request
export async function POST(request) {
  const response = await yoga.handleRequest(request, {});
  return new Response(response.body, {
    status: response.status,
    headers: response.headers,
  });
}
