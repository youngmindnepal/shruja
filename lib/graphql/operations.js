// lib/graphql/operations.js
import { gql } from 'graphql-request';

export const GET_DASHBOARD = gql`
  query GetDashboard {
    dashboard {
      user {
        id
        name
        email
        phone
        address
        profilePicture
        status
        createdAt
        role {
          id
          name
          permissions {
            permission {
              id
              name
              resource
              action
              category
            }
          }
        }
        userPermissionOverrides {
          permission {
            resource
            action
          }
          isGranted
        }
      }
      stats {
        videosWatched
        hoursLearned
        certificates
        skillLevel
      }
    }
  }
`;

export const GET_USER_PERMISSIONS = gql`
  query GetUserPermissions {
    me {
      id
      role {
        name
        permissions {
          permission {
            resource
            action
          }
        }
      }
      userPermissionOverrides {
        permission {
          resource
          action
        }
        isGranted
      }
    }
  }
`;
