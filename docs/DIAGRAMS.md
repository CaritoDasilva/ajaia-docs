# Ajaia Docs: architecture diagrams

Ajaia Docs is a small collaborative document editor. People write and format documents, share them with a teammate, and use files in three ways: as a new document, imported into an open draft, or attached to a document. Everything below is drawn from the code in the repository.

Sign-in is simulated: the person picks one of three seeded users (Ana, Bruno, Carla), and a cookie named `uid` remembers the choice. This is not real security.

---

## 1. System overview

```mermaid
flowchart LR
  person["Person using a browser"] --> ui["Browser app<br/>React pages and TipTap editor"]
  ui -->|"JSON requests over HTTPS"| server["Next.js app on Vercel<br/>pages and API route handlers"]
  server -->|"production"| turso[("Turso database<br/>libSQL, hosted")]
  server -.->|"development only"| local[("local.db file<br/>on the developer machine")]
  github["GitHub repository<br/>push to main"] -->|"Vercel builds and deploys"| server
```

The browser shows the pages and the editor. The server, built with Next.js and hosted on Vercel, answers each request and stores data in a Turso database. On a developer's machine the same code uses a single local file instead. A push to the main branch on GitHub is what triggers a new deployment.

---

## 2. Front end

```mermaid
flowchart TD
  subgraph Pages
    home["/ home page"]
    editorpage["/documents/id editor page"]
  end
  home --> hv["HomeView"]
  hv --> us["UserSwitcher"]
  hv --> dl["DocumentLists<br/>My documents, Shared with me"]
  hv --> ic["ImportControl<br/>Upload file"]
  hv --> nd["NewDocumentButton"]
  editorpage --> ep["EditorPage<br/>loads one document"]
  ep --> bar["EditorBar<br/>back link and Share"]
  ep --> de["DocumentEditor<br/>TipTap editor"]
  ep --> sp["SharePanel<br/>Share button"]
  de --> tb["Toolbar"]
  de --> ti["TitleInput"]
  de --> ss["SaveStatus"]
  de --> cn["ConflictNotice"]
  de --> iid["ImportIntoDraft<br/>Import file"]
  ep --> att["Attachments<br/>list, attach, download, remove"]
  pick["pickFile<br/>check type and size"]
  ic --> pick
  iid --> pick
  att --> pick
  toast["ToastProvider<br/>success and error messages"]
  de --> saver["autosaver.ts<br/>save queue"]
  sp --> sd["ShareDialog"]
  api["api-client.ts<br/>one fetch helper"]
  us -->|"GET and POST /api/session"| api
  dl -->|"GET /api/documents"| api
  nd -->|"POST /api/documents"| api
  ic -->|"POST /api/import"| api
  iid -->|"POST /api/convert"| api
  att -->|"GET, POST, DELETE attachments"| api
  ep -->|"GET /api/documents/id"| api
  saver -->|"PATCH /api/documents/id"| api
  sp -->|"GET /api/session and document"| api
  sd -->|"PUT or DELETE share"| api
  cn -.->|"reload latest"| ep
```

There are two pages. The home page lists documents and holds the user switcher, the upload button and the new-document button. The editor page holds the text editor, the Save button and save status, the import control, the attachments section and the share dialog. The three upload controls check the chosen file with the same utility, `pickFile`, before sending it. Actions report success or failure through toast messages. Every component reaches the server through one small helper (downloads are plain links), and the autosaver is the only part that sends document text.

---

## 3. Back end

### 3a. Request path through the route handlers

```mermaid
flowchart TD
  req(["Request reaches a route handler"]) --> kind{"Which route?"}
  kind -->|"GET or POST /api/session"| sess["Sign-in route<br/>POST checks body with Zod, no sign-in needed"]
  kind -->|"Every other route"| auth{"Signed in?<br/>uid cookie matches a user"}
  auth -->|"no"| e401["401 unauthenticated"]
  auth -->|"yes"| ids{"Route ids well formed?"}
  ids -->|"no"| e404i["404 not found"]
  ids -->|"yes, or none"| action{"Which action?"}
  action -->|"Create document"| zodc["Zod check of body"]
  action -->|"List documents"| listq["Query owned and shared rows"]
  action -->|"Read one document"| readacc["Access rule in the query<br/>owner or shared"]
  readacc -->|"no access"| e404r["404 not found"]
  action -->|"Save with PATCH"| pacc["Access check first<br/>body is not read yet"]
  pacc -->|"no access"| e404p["404 not found"]
  pacc -->|"access"| pzod["Zod check of body<br/>then content size and schema check"]
  pzod -->|"invalid"| e400p["400 or 413"]
  pzod -->|"valid"| ver{"Version still current<br/>and access still valid?"}
  ver -->|"no"| e409["409 version conflict"]
  action -->|"Delete, share or unshare"| oacc["Owner check<br/>requireOwner"]
  oacc -->|"no access at all"| e404o["404 not found"]
  oacc -->|"shared editor"| e403["403 forbidden"]
  oacc -->|"owner"| owner["Change runs in the database"]
  action -->|"Import or convert a file"| imp["Body size, file type and size,<br/>unzip and tag limits, then convert"]
  action -->|"Attachments"| att["Access rule<br/>10 files of 1 MB per document"]
  att -->|"no access"| e404a["404 not found"]
  zodc --> db[("libSQL database<br/>users, documents, shares, attachments")]
  att --> db
  listq --> db
  readacc --> db
  ver -->|"yes"| db
  owner --> db
  imp --> db
  sess --> db
```

Every request first asks who is signed in, except the sign-in route, and then rejects malformed ids. Each action then runs its own checks before the database is changed. JSON bodies must be declared as JSON and stay under 2.5 MB. Saved content is checked for depth and schema, and only http, https and mailto links are kept. An outsider gets the same "not found" answer as for a document that does not exist. The PATCH route checks access before it even reads the body, so an outsider learns nothing from the body's validity.

### 3b. Data model

```mermaid
erDiagram
  USERS ||--o{ DOCUMENTS : "owns"
  USERS ||--o{ SHARES : "is given access"
  DOCUMENTS ||--o{ SHARES : "is shared through"
  DOCUMENTS ||--o{ ATTACHMENTS : "carries"
  USERS ||--o{ ATTACHMENTS : "uploads"
  USERS {
    text id PK
    text name
    text email UK
  }
  DOCUMENTS {
    text id PK
    text owner_id FK
    text title
    text content_json "TipTap JSON"
    int version "starts at 1"
    text created_at
    text updated_at
  }
  SHARES {
    text document_id PK
    text user_id PK
    text created_at
  }
  ATTACHMENTS {
    text id PK
    text document_id FK
    text uploader_id FK
    text name
    int size
    blob data
    text created_at
  }
```

There are four tables. A user can own many documents. A document can be shared with many users, and each share is a row in the `shares` table, so a pair of document and user appears only once. The document's text is stored as TipTap JSON, and its `version` number goes up by one on every successful save. Attachment bytes are stored in the database and are deleted with their document ([ADR-001](ADR-001-attachment-storage.md)).

---

## 4. Integration

### 4a. Autosave with a version conflict (409)

```mermaid
sequenceDiagram
  actor P as Person typing
  participant E as Editor and autosaver
  participant A as PATCH route
  participant D as Database
  participant O as Another user
  O->>A: PATCH with version 4 (saves first)
  A->>D: update, version 4 becomes 5
  D-->>A: one row changed
  A-->>O: 200 with version 5
  P->>E: types more text
  E->>E: waits 0.8 s after a pause, at most 5 s
  E->>A: PATCH with version 4 (stale)
  A->>D: update only if version is still 4
  D-->>A: no row changed
  A->>D: check access
  D-->>A: user still has access
  A-->>E: 409 version_conflict
  alt Our earlier save had no reply
    E->>A: GET document
    A-->>E: latest version
    Note over E: If our text landed, keep going
  end
  E-->>P: Could not save, editing turned off, reload offered
  Note over E,A: Network or 5xx errors retry with a growing delay up to 15 s. Other 4xx errors stop and show Try again.
```

The editor sends one save at a time, and each save says which version it is based on. If someone else saved first, the server refuses the stale save with a 409 and overwrites nothing. The person then sees that the editor is locked and is offered a reload. Only if the editor's own earlier save may have gone through without a reply does it first check the server.

### 4b. File import

```mermaid
sequenceDiagram
  actor P as Person
  participant H as Home page upload control
  participant I as POST /api/import
  participant U as Import checks
  participant C as Converter for txt md docx
  participant D as Database
  P->>H: picks a .txt, .md or .docx file
  H->>I: POST form with file field, sign-in cookie sent
  I->>I: sign-in check, 401 if none
  I->>U: file
  alt No file or wrong type
    U-->>H: 400 no_file or 415 unsupported_type
  else Empty file
    U-->>H: 400 empty_file
  else Larger than 1 MB
    U-->>H: 413 too_large
  else Accepted
    U->>C: convert to editor JSON
    alt .docx cannot be read
      C-->>H: 400 unreadable_file
    else Converted
      C-->>U: editor JSON, images and unknown tags dropped
      U->>U: check expanded size and editor schema, 413 or 400
      U->>D: insert new document owned by the uploader
      D-->>U: new id
      U-->>H: 201 with id
      H->>H: open /documents/id
    end
  end
```

An upload is checked in a fixed order: the person must be signed in, then the type, then the file must not be empty, then it must be 1 MB or less. Only then is the file converted through the same editor rules the browser uses, so unknown tags and images are dropped. The result becomes a new document owned by whoever uploaded it, and the browser opens it.

---

### 4c. Import into an open draft

```mermaid
sequenceDiagram
  actor P as Person
  participant E as Editor, ImportIntoDraft
  participant C as POST /api/convert
  participant S as Autosaver
  participant A as PATCH route
  P->>E: Import file
  E->>E: pickFile checks type and size
  E->>C: POST form with the file
  C-->>E: editor JSON, nothing saved
  E->>E: insert at the cursor, never over selected text
  E->>S: content changed
  S->>A: PATCH with current version
```

The server only converts the file. The editor inserts the result and the normal autosave stores it, so importing follows the same version rule as typing.

### 4d. Attachments

```mermaid
sequenceDiagram
  actor P as Owner or shared editor
  participant U as Attachments section
  participant R as Attachment routes
  participant D as Database
  P->>U: Attach file
  U->>U: pickFile checks type and size
  U->>R: POST form with the file
  R->>D: one insert that checks access and the limit of 10
  alt No row inserted
    R-->>U: 404 no access, or 409 too many
  else Stored
    R-->>U: 201 with name, size and uploader
  end
  P->>U: Download
  U->>R: GET one attachment
  R-->>U: bytes as a download, never rendered
  P->>U: Remove
  U->>R: DELETE
  R-->>U: 204, or 403 unless owner or uploader
```

Access is decided on the server for every attachment request. The type is judged by the file extension only.

---

## 5. User flow

```mermaid
flowchart TD
  start(["Open the app"]) --> home["Home page<br/>user switcher at the top"]
  home --> pick["Pick Ana, Bruno or Carla<br/>sign-in is simulated"]
  pick --> lists["Home lists<br/>My documents and Shared with me"]
  lists --> act{"What next?"}
  act -->|"New document"| newdoc["Blank document created and opened"]
  act -->|"Upload file"| upl["Upload txt, md or docx up to 1 MB<br/>new document created and opened"]
  act -->|"Open a document"| open["Editor opens with latest saved text"]
  newdoc --> open
  upl --> open
  open --> edit["Type and format<br/>autosave, or Save and Ctrl+S"]
  edit --> files["Import a file into the draft<br/>or attach, download and remove files"]
  edit --> stale{"Someone saved a newer version?"}
  stale -->|"yes"| conflict["Could not save<br/>editing turned off"]
  conflict --> reload["Reload latest version<br/>unsaved changes are removed"]
  reload --> open
  stale -->|"no"| role{"Am I the owner?"}
  role -->|"yes"| share["Share button opens dialog<br/>Give access or Remove access"]
  share --> teammate["Teammate signs in as their name<br/>sees it under Shared with me"]
  role -->|"no, shared editor"| limited["Shows Shared by owner<br/>cannot share or delete"]
  outsider(["Outsider, not on the share list"]) --> notfound["Opening the link shows<br/>Document not found"]
```

A person picks a user, then creates, uploads or opens a document, and can bring files into it or attach them. The owner can share it with teammates, and a shared editor can edit it but cannot share it. An outsider who opens the link sees "Document not found", the same as for a document that does not exist.
