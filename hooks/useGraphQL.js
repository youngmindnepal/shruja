// hooks/useGraphQL.js
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';

export function useGraphQL(query, variables = {}) {
  const { data: session, status } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      if (status !== 'authenticated') {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch('/api/graphql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query, variables }),
        });

        const result = await response.json();

        if (isMounted) {
          if (result.errors) {
            setError(new Error(result.errors[0].message));
          } else {
            setData(result.data);
            setError(null);
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(err);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [status]);

  const executeMutation = async (mutationQuery, mutationVariables = {}) => {
    try {
      const response = await fetch('/api/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: mutationQuery,
          variables: mutationVariables,
        }),
      });

      const result = await response.json();

      if (result.errors) {
        return { data: null, error: new Error(result.errors[0].message) };
      }

      return { data: result.data, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  };

  return { data, error, loading, executeMutation };
}
