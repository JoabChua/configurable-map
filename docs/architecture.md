# Architecture details

The system diagram is in the [README](../README.md#architecture).

## Starting the app

```mermaid
sequenceDiagram
  participant App as Web app
  participant API
  participant GIS as ArcGIS

  par
    App->>GIS: Load the layer
    GIS-->>App: Fields and features
  and
    App->>API: GET /users
    API-->>App: Demo users
    App->>API: GET configurations
    App->>API: GET default (or the linked configuration)
    API-->>App: List and configuration
  end
  App->>App: Drop attributes the dataset no longer has
  App->>App: Apply to the map and table
```

If the API can't be reached, the map still loads with the layer's own styling and the app offers a retry.

## Saving and sharing

```mermaid
sequenceDiagram
  actor Alice
  actor Ben
  participant API
  participant DB as SQLite

  Alice->>API: POST configuration (name, config)
  API->>API: Validate and set the owner to the signed-in user
  API->>DB: Insert as private
  API-->>Alice: 201 Created
  Ben->>API: GET Alice's configuration
  API-->>Ben: 404 Not Found
  Alice->>API: POST publish
  API->>DB: Set visibility to published
  API-->>Alice: 200 OK
  Ben->>API: GET configurations
  API-->>Ben: Includes Alice's configuration
```

## Possible production deployment

**Not built.** This shows where the current pieces could go on AWS.

```mermaid
flowchart LR
  user([User]) --> cdn["CloudFront"]
  cdn --> s3["S3<br/>web app"]
  cdn --> alb["Load balancer"]
  alb --> ecs["ECS Fargate<br/>API containers"]
  ecs --> rds[("RDS Postgres")]
  user -- "sign in" --> idp["Identity provider<br/>OIDC"]
  ecs -- "verify tokens" --> idp
  user -- "features" --> arcgis["ArcGIS feature service"]
```

What would change in the code: the two repository classes and database setup move to Postgres, the header check becomes token verification, and the API gets a compiled build. The service methods become async, because Postgres drivers are. The API contract and the ownership rules stay the same. Infrastructure would be defined in Terraform.
