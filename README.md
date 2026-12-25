<img src="frontend/src/assets/logo/jobmatch-icon.svg" alt="JobMatch logo: two people as matching puzzle pieces" width="96" />

# JobMatch

JobMatch is a two-sided job matching platform that connects job seekers and companies based on their profiles, skills, preferences, and requirements.

This project is open source and actively developed. Issues, pull requests, and ideas are welcome, regardless of experience level.

<p>
  <img src="https://img.shields.io/badge/React%2018-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 18" height="36" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" height="36" />
  <img src="https://img.shields.io/badge/Vite%208-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" height="36" />
  <img src="https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white" alt="Axios" height="36" />
</p>

<p>
  <img src="https://img.shields.io/badge/.NET%2010-512BD4?style=for-the-badge&logo=dotnet&logoColor=white" alt=".NET 10" height="36" />
  <img src="https://img.shields.io/badge/ASP.NET%20Core-512BD4?style=for-the-badge&logo=dotnet&logoColor=white" alt="ASP.NET Core" height="36" />
  <img src="https://img.shields.io/badge/EF%20Core-512BD4?style=for-the-badge&logo=dotnet&logoColor=white" alt="Entity Framework Core" height="36" />
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" height="36" />
  <img src="https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white" alt="JWT" height="36" />
  <img src="https://img.shields.io/badge/Swagger-85EA2D?style=for-the-badge&logo=swagger&logoColor=black" alt="Swagger" height="36" />
</p>

<p>
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" height="36" />
  <img src="https://img.shields.io/badge/Testing%20Library-E33332?style=for-the-badge&logo=testinglibrary&logoColor=white" alt="Testing Library" height="36" />
  <img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge" alt="Playwright" height="36" />
  <img src="https://img.shields.io/badge/xUnit-512BD4?style=for-the-badge" alt="xUnit" height="36" />
  <img src="https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white" alt="ESLint" height="36" />
  <img src="https://img.shields.io/badge/GitHub%20Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" height="36" />
</p>

## Screenshots

The left column shows the job seeker's view, the right column the company's view. The app UI is currently in German.

<table>
  <tr>
    <th width="50%">Job seeker</th>
    <th width="50%">Company</th>
  </tr>
  <tr>
    <td><img src="frontend/src/assets/screenshots/profile_screen_user.jpeg" alt="Job seeker profile preview" /></td>
    <td><img src="frontend/src/assets/screenshots/profile_screen_company.jpeg" alt="Company profile preview" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Profile preview: how the profile appears to the other side</sub></td>
  </tr>
  <tr>
    <td><img src="frontend/src/assets/screenshots/questions_screen_user.jpeg" alt="Job seeker questionnaire answers" /></td>
    <td><img src="frontend/src/assets/screenshots/questions_screen_company.jpeg" alt="Company questionnaire answers" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Answer overview: 45 questions grouped into categories, with filters and collapsible sections</sub></td>
  </tr>
  <tr>
    <td><img src="frontend/src/assets/screenshots/match_screen_1.jpeg" alt="Job seeker swiping a matching company" /></td>
    <td><img src="frontend/src/assets/screenshots/match_screen_2.jpeg" alt="Company swiping a matching candidate" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Swipe screen with match score, reasons, and labeled actions (also by keyboard, with undo)</sub></td>
  </tr>
  <tr>
    <td><img src="frontend/src/assets/screenshots/match_screen_3.jpeg" alt="Match confirmation after mutual interest" /></td>
    <td><img src="frontend/src/assets/screenshots/match_screen_4.jpeg" alt="Match list with unlocked contact" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Mutual interest creates a match: confirmation in place of the card, then the match list with unlocked contact (company view)</sub></td>
  </tr>
  <tr>
    <td><img src="docs/test-screenshots/16-eure-stellen.png" alt="Company overview of job postings" /></td>
    <td><img src="docs/test-screenshots/15-stelle-anlegen.png" alt="Form for a new job posting" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Companies manage several job postings, each matched with the questionnaire of its category (company view)</sub></td>
  </tr>
</table>

## Concept

Instead of having to apply to each company individually, job seekers create a reusable profile containing the information typically required during the application process.

Companies also create their own profiles and define their requirements, expectations, and working conditions.

In addition, both sides complete a job-specific questionnaire. The answers provide a common basis for matching and make the requirements and expectations of both sides easier to compare.

The platform compares both sides and identifies suitable matches.

```text
Job Seeker Profile
     │
     ▼
  Questionnaire ───────┐
                       │
                       ▼
                 Matching Engine
                       ▲
                       │
  Questionnaire ───────┘
     ▲
     │
Company Profile
     │
     ▼
     Match
```

The goal is not only to provide a matching score, but also to make it understandable why two profiles are a good fit.

A match is created when both sides express interest. The interaction does not have to rely on a swipe-based principle. Swiping is simply one possible user interface for expressing interest.

## Features

* Registration as a job seeker or a company, with email confirmation
* Login with JWT authentication, resend confirmation, and password reset by email link
* Short-lived access tokens and rotating refresh tokens using HttpOnly cookies
* Detection of reuse of already consumed refresh tokens
* Detailed, editable profiles
* Information about skills, experience level, salary expectations, remote preferences, availability, links, and other details
* Job-specific questionnaires for job seekers and companies
* Four job categories: **Junior Developer**, **QA Engineer**, **UX/UI Designer**, and **Data Analyst**
* Several job postings per company: create, edit, pause, and publish again
* Complete overview of previously answered questions
* Ability to edit answers afterwards
* Matching engine for comparing answers from both sides
* Weighted matching criteria, including salary, location, skills, and experience
* Up to three must-haves per side; unsuitable cards move to the end
* Transparent match score with explanations
* Mutual interest model
* A real match is only created when both sides express interest
* Swipe interface for browsing suitable profiles
* Match list with contact unlocked after mutual interest
* New matches are highlighted and, if wanted, announced by email
* Report and block users; blocks can be lifted again
* Data export (JSON) and account deletion in "Daten und Konto"
* Responsive layout for desktop, tablet, and mobile devices

## Questionnaire and Matching

JobMatch does not rely exclusively on traditional profile data for matching.

Job seekers and companies complete their own questionnaire for the selected job category. This makes it possible to compare not only technical skills, but also expectations regarding collaboration.

In every job category, each side can answer 45 questions in seven categories. With the **quick start** ("Schnellstart"), the 11 required questions are enough to see the first cards. QA Engineer, UX/UI Designer, and Data Analyst have their own technical questions; the other questions are shared. The examples show **Junior Developer**. Every question has a counterpart on the other side, so the answers can be compared directly:

| Category | Examples (job seeker ↔ company) |
|---|---|
| Technik | Technologies, skill level at the start, development areas, tools (Git, Docker, …), working methods (Scrum, Code Reviews, …), code quality, features vs. maintenance, AI tools |
| Zusammenarbeit | Working style, responsibility, team languages, feedback frequency, pair programming, sync vs. async communication, meetings, team size, error culture, clearly described tasks, customer contact |
| Lernen und Entwicklung | Onboarding, buddy, learning style vs. knowledge sharing, training budget, career direction |
| Rahmenbedingungen | Work model, office days, weekly hours, start date, overtime, contract type, flexible hours, business travel, salary levels, required German level |
| Werte | Priorities vs. offers, flat hierarchies, industry, social impact |
| Bewerbungsprozess | Preferred interview formats, time until an offer |
| Persönlich | Free-text answers about motivation, problem solving, expectations, recent projects, and culture |

Questions marked as required must be answered; all others are optional. The questionnaire is filled in step by step per category, and the answer overview groups the answers the same way, with filters for each category and for open questions.

Questions about age, family, origin, religion, health, or disability are deliberately not asked (special categories under Art. 9 GDPR; discriminatory under the German AGG).

The answers are compared and converted into a match score.

Different criteria can be weighted so that important aspects have a stronger influence on the matching result. The card also shows how many of the 44 criteria could be compared.

Each side can mark up to three answers as a **must-have** ("Muss"). If one is not met, the card names it and moves to the end of the list. Nothing is hidden, and the score itself does not change.

In addition, reasons for the match are displayed so that the result remains understandable.

### How the score is calculated

| Part | Weight | Method |
|---|---:|---|
| Choice questions (40 weighted criteria) | 85 % (together with key facts) | Coverage of needs and wishes, partial points for neighbouring answers (e.g. hybrid vs. remote), and "at least / at most" comparisons (e.g. office days, German level) |
| Key facts from profile and job posting (4 weighted criteria) | included above | Salary wish vs. salary range, location (by place name, not for remote jobs), skills, and experience level |
| Personal free-text questions | 15 % | Shared topics, compared with the Dice coefficient |

Criteria that at least one side left unanswered are skipped, and the remaining weights are redistributed, so optional questions never lower a score just because they are empty. The weights are defined in `backend/Services/MatchingService.cs`.

Broad interests or additional offers do not lower the score. Before a match, companies only learn whether the salary fits, never the requested amount; individual answers stay hidden as well.

For the free-text answers, `TextThemes` (in `backend/Services`) looks for topics such as feedback, mentoring, initiative, or error culture using a fixed list of keywords and word stems. If both sides share at least two topics, they are shown as a reason, for example: "Ihr legt beide Wert auf Weiterentwicklung, Mentoring und eigenständiges Problemlösen".

> **Note on APIs:** The free-text evaluation runs entirely on the JobMatch server and needs **no external API**. Its limit: it recognizes keywords, not meaning, so synonyms outside the list are missed. Evaluating texts with real language understanding (e.g. an LLM such as Claude) would require an external API. Free-text answers would then be sent to that provider, which requires a data processing agreement (Art. 28 GDPR), an update of the privacy policy, and an API key with ongoing costs.

### Answer Overview

After completing the questionnaire, users can view their answers at any time in a dedicated overview.

The overview displays:

* All questions of the selected questionnaire
* The corresponding saved answer
* Multiple-choice selections
* Scale values
* The option to edit the questionnaire again

This keeps it transparent which information is currently stored and used for matching.

## Application Flow

The current application flow is:

```text
Registration / Login
        │
        ▼
     Profile
        │
        ▼
Job Category (job seeker) / Job Posting (company)
        │
        ▼
 Complete Questionnaire
        │
        ▼
   Answer Overview
        │
        ├── Edit Answers
        │
        ▼
 Matching Profiles
        │
        ▼
   Show Interest
        │
        ▼
  Mutual Interest
        │
        ▼
       Match
```

## Technology Stack

### Frontend

* React
* Vite
* react-tinder-card
* Material Symbols (self-hosted)

### Backend

* ASP.NET Core Web API on .NET 10
* Controller-based architecture
* Entity Framework Core
* SQLite
* ASP.NET Core Identity
* JWT access tokens
* Rotating refresh tokens
* HttpOnly cookies
* Swagger / OpenAPI

## Design

### Color Palette

<img src="docs/colors/palette.svg" alt="Core palette: Night blue #121A42, Navy #293681, Royal blue #3168D6, Ice blue #95CCDD, Mint #D0E7E6, Mist #EAEFF2" width="840" />

Six core colors carry the whole interface. The layout uses a **navy frame**: navy navigation, a night-blue footer, content on the light mist background, and white cards. Royal blue is reserved for the one primary action per screen. Ice blue and mint mark badges, active items, and section headers. On phones, the main sections move to a navy tab bar at the bottom.

All colors are CSS variables in [`frontend/src/styles/global.css`](frontend/src/styles/global.css). Hover and selected states use dedicated variants of the same palette instead of introducing unrelated colors.

#### Frame and brand

| | Variable | Hex | Used for |
|:---:|---|---|---|
| <img src="docs/colors/293681.svg" width="56" height="28" alt="#293681"> | `--color-nav-bg` | `#293681` | Navigation bar, hover state of primary buttons (`--color-accent-hover`) |
| <img src="docs/colors/121A42.svg" width="56" height="28" alt="#121A42"> | `--color-footer-bg` | `#121A42` | Footer |
| <img src="docs/colors/D0E7E6.svg" width="56" height="28" alt="#D0E7E6"> | `--color-nav-text` / `--color-footer-text` | `#D0E7E6` | Text in navigation and footer |
| <img src="docs/colors/95CCDD.svg" width="56" height="28" alt="#95CCDD"> | `--color-nav-active-bg` | `#95CCDD` | Active navigation item, logo accent |

#### Surfaces

| | Variable | Hex | Used for |
|:---:|---|---|---|
| <img src="docs/colors/EAEFF2.svg" width="56" height="28" alt="#EAEFF2"> | `--color-bg` | `#EAEFF2` | Page background |
| <img src="docs/colors/FFFFFF.svg" width="56" height="28" alt="#FFFFFF"> | `--color-surface` | `#FFFFFF` | Cards and containers |
| <img src="docs/colors/D0E7E6.svg" width="56" height="28" alt="#D0E7E6"> | `--color-surface-subtle` / `--color-section-head` / `--color-chip-bg` | `#D0E7E6` | Section headers, chips, filters, page frame |
| <img src="docs/colors/BCD9DF.svg" width="56" height="28" alt="#BCD9DF"> | `--color-border` | `#BCD9DF` | Borders and subtle separators |
| <img src="docs/colors/95CCDD.svg" width="56" height="28" alt="#95CCDD"> | `--color-border-strong` | `#95CCDD` | Prominent separators, outlined buttons |

#### Text

| | Variable | Hex | Used for |
|:---:|---|---|---|
| <img src="docs/colors/121A42.svg" width="56" height="28" alt="#121A42"> | `--color-text-primary` | `#121A42` | Body text and headings |
| <img src="docs/colors/293681.svg" width="56" height="28" alt="#293681"> | `--color-text-secondary` | `#293681` | Labels, subheadings, secondary text |
| <img src="docs/colors/4F6896.svg" width="56" height="28" alt="#4F6896"> | `--color-text-muted` | `#4F6896` | Hints and metadata |

#### Interaction and highlights

| | Variable | Hex | Used for |
|:---:|---|---|---|
| <img src="docs/colors/3168D6.svg" width="56" height="28" alt="#3168D6"> | `--color-accent` | `#3168D6` | Primary buttons, progress bars, selected chips |
| <img src="docs/colors/EAF0FC.svg" width="56" height="28" alt="#EAF0FC"> | `--color-accent-bg` | `#EAF0FC` | Hover and selected backgrounds, icon tiles |
| <img src="docs/colors/95CCDD.svg" width="56" height="28" alt="#95CCDD"> | `--color-highlight` | `#95CCDD` | Match badge, tags, card top stripe |
| <img src="docs/colors/293681.svg" width="56" height="28" alt="#293681"> | `--color-highlight-text` | `#293681` | Text on badges |

#### Status

| | Variable | Hex | Used for |
|:---:|---|---|---|
| <img src="docs/colors/A82525.svg" width="56" height="28" alt="#A82525"> | `--color-danger-text` | `#A82525` | Error text, "Passen" button |
| <img src="docs/colors/D93838.svg" width="56" height="28" alt="#D93838"> | `--color-danger` | `#D93838` | Error borders |
| <img src="docs/colors/FCE8E8.svg" width="56" height="28" alt="#FCE8E8"> | `--color-danger-bg` | `#FCE8E8` | Error message background, "x offen" badge |
| <img src="docs/colors/E2F4EB.svg" width="56" height="28" alt="#E2F4EB"> | `--color-success-bg` | `#E2F4EB` | Success message background |

#### Text and background pairs

Every text/background combination used in the app meets WCAG AA (at least 4.5:1); most reach AAA (7:1).

| Preview | Text | Background | Contrast | Used for |
|:---:|---|---|---|---|
| <img src="docs/colors/pair-121A42-FFFFFF.svg" width="120" height="36" alt="Body text on cards"> | `--color-text-primary` | `--color-surface` | 16.8:1 (AAA) | Body text on cards |
| <img src="docs/colors/pair-D0E7E6-121A42.svg" width="120" height="36" alt="Footer"> | `--color-footer-text` | `--color-footer-bg` | 13.0:1 (AAA) | Footer |
| <img src="docs/colors/pair-121A42-D0E7E6.svg" width="120" height="36" alt="Section headers"> | `--color-text-primary` | `--color-section-head` | 13.0:1 (AAA) | Section headers |
| <img src="docs/colors/pair-121A42-95CCDD.svg" width="120" height="36" alt="Active navigation item"> | `--color-nav-active-text` | `--color-nav-active-bg` | 9.6:1 (AAA) | Active navigation item |
| <img src="docs/colors/pair-D0E7E6-293681.svg" width="120" height="36" alt="Navigation"> | `--color-nav-text` | `--color-nav-bg` | 8.4:1 (AAA) | Navigation |
| <img src="docs/colors/pair-293681-95CCDD.svg" width="120" height="36" alt="Match badge"> | `--color-highlight-text` | `--color-highlight` | 6.2:1 (AA) | Match badge |
| <img src="docs/colors/pair-A82525-FCE8E8.svg" width="120" height="36" alt="Error messages"> | `--color-danger-text` | `--color-danger-bg` | 6.0:1 (AA) | Error messages |
| <img src="docs/colors/pair-FFFFFF-3168D6.svg" width="120" height="36" alt="Primary buttons"> | white | `--color-accent` | 5.1:1 (AA) | Primary buttons |
| <img src="docs/colors/pair-4F6896-EAEFF2.svg" width="120" height="36" alt="Supporting text on the page background"> | `--color-text-muted` | `--color-bg` | 4.8:1 (AA) | Hints on the page background |

The swatches and contrast values are generated from `global.css`. After changing a color, run `npm run colors` in `frontend/`.

### Accessibility

* All text/background pairs meet WCAG AA contrast (see the table above)
* Every interactive element shows a visible keyboard focus ring (`--focus-ring`)
* The swipe screen can be used with the keyboard (← pass, → show interest), and the last rating can be undone
* Icons are decorative (`aria-hidden`); actions always carry a text label
* Animations respect `prefers-reduced-motion`

## Project Structure

```text
JobMatch/
├── backend/
│   ├── Program.cs
│   ├── Data/
│   │   └── AppDbContext, DbSeeder, Demo Profile Data
│   ├── Entities/
│   │   └── Identity Entities, Profile, JobPosting, QuestionnaireResponse,
│   │       Interest, Block, Report
│   ├── Auth/
│   │   └── ITokenService, TokenService, JwtSettings
│   ├── Models/
│   │   └── Authentication and Questionnaire DTOs
│   ├── Services/
│   │   └── Question Catalog, Matching Engine, Email
│   └── Controller/
│       └── Authentication, Account, Profile, Jobs, Questionnaire,
│           Matching and Safety APIs
│
└── frontend/
    └── src/
        ├── components/
        │   └── Navbar, SwipeCard, TagInput, ToggleGroup, Icon, ...
        ├── pages/
        │   └── AuthForm, ProfileForm, ProfileCard, JobTypeSelect,
        │       QuestionnairePage, QuestionnaireOverview, SwipeScreen, Matches,
        │       Jobs, JobForm, AccountPage, EmailPages, DevMailbox
        ├── hooks/
        │   └── useBreakpoint, useSwipe
        ├── styles/
        │   └── global.css (color palette and base styles)
        ├── data/
        │   └── Mock data for job offers and candidates
        ├── api.js
        │   └── API communication and authentication
        └── App.jsx
```

## Getting Started

### Prerequisites

* .NET SDK 10
* Node.js 24 (24.15 or newer) or 22 (22.22.2 or newer)
* npm

### Using the Cloned Repository

If you have cloned this repository, you can go directly to [Running the Application](#running-the-application).

All required packages are already defined in `backend.csproj` and `frontend/package.json`.

### Creating the Projects from Scratch

Only relevant if you are setting up a project like this from scratch instead of cloning this repository.

#### Backend

```bash
dotnet new webapi -controllers -n backend
cd backend
```

The `-controllers` flag is important. Without it, .NET creates a Minimal API project without a `Controllers/` folder by default.

#### Frontend

```bash
npm create vite@latest frontend -- --template react
cd frontend
```

## Installing Packages

### Backend

```bash
cd backend
dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer
dotnet add package Microsoft.AspNetCore.Identity.EntityFrameworkCore
dotnet add package Microsoft.EntityFrameworkCore.Sqlite
dotnet add package Microsoft.EntityFrameworkCore.Design
dotnet add package Swashbuckle.AspNetCore
```

### Frontend

```bash
cd frontend
npm install
npm install react-tinder-card @react-spring/web --legacy-peer-deps
npm install -D material-symbols --legacy-peer-deps
```

`react-tinder-card` handles the swipe gesture and requires `@react-spring/web` for the animation.

The `--legacy-peer-deps` flag is required because the declared peer dependency of `react-tinder-card` does not yet include React 19.

## Icons

Material Symbols are self-hosted as a small subset that contains only the icons JobMatch uses (about 5 KB instead of 4 MB). The font lives in `frontend/src/assets/fonts/material-symbols-subset.woff2` and is included via `@font-face` in `global.css`. It is served by the app itself instead of Google Fonts, so no visitor IP addresses are sent to a third party (GDPR).

After adding a new icon (`<Icon name="..." />`), regenerate the subset:

```bash
cd frontend
pip install fonttools brotli
npm run icons
```

The script `scripts/subset-icons.py` finds the icon names used in `src/`, resolves them via the font's ligature table (including aliases such as `location_on`), and writes the subset with the axes fixed to the values used in the app. The full source font comes from the `material-symbols` dev dependency.

## Configuration

### JWT Key (required)

The JWT signing key is not stored in the repository. The backend refuses to start without a key of at least 32 bytes.

For local development, store it with ASP.NET Core User Secrets (the project is already initialized):

```bash
cd backend
dotnet user-secrets set "JwtSettings:Key" "<a long random value>"
```

In other environments, provide it via the environment variable `JwtSettings__Key`.

### Login Rate Limit

Login and registration each allow 10 attempts per minute and IP address, then answer with `429` and the waiting time. Change this with `RateLimiting:AuthAttempts` and `RateLimiting:AuthWindowSeconds` in `appsettings.json`. Behind a reverse proxy, also configure forwarded headers for that proxy; otherwise all users share the proxy's address and one limit.

### Allowed Frontend Origins

CORS only allows the origins listed under `Frontend:Urls` in `appsettings.json` (default: `http://localhost:5173`). If the frontend runs on a different port, add it there or set an environment variable. `Frontend__Urls__1=http://localhost:5180` allows port 5180 in addition to the default; `Frontend__Urls__0` would replace the default.

### Emails

In `Development`, no email leaves the computer. All messages (confirmation, password reset, new match) appear in a test mailbox: use "Test-Postfach öffnen" after registering or requesting a link. It is kept in memory and is empty after a restart.

Outside `Development`, the mailbox does not exist and no mail service is connected yet: a real `IEmailSender` (see `backend/Services/Email.cs`) is needed before confirmation links reach anyone. Links always point to the first address in `Frontend:Urls`.

## Running the Application

### Backend

```bash
cd backend
dotnet run
```

The Swagger user interface is available at `/swagger` once the API is running.

When running in the `Development` environment (the default for `dotnet run`), two demo accounts with pre-filled example profiles are created. They are not created in other environments. They are already confirmed and can log in directly. Existing local databases are migrated on start; back up `backend/jobmatch.db` first, because this migration cannot be reverted.

* **Company account:** `admin@jobmatch.com` / `Admin123!`
* **Job seeker account:** `user@jobmatch.com` / `User123!`

### Frontend

```bash
cd frontend
npm run dev
```

By default, the frontend expects the API at:

```text
http://localhost:5254
```

This value can be overridden using the `VITE_API_URL` environment variable.

Example:

```text
VITE_API_URL=http://localhost:5254
```

## Tests

JobMatch has 304 automated tests, including accessibility (axe, WCAG 2.2 AA) and load time checks. Each run uses its own temporary database:

```bash
dotnet test backend.Tests          # backend: unit + integration (xUnit)
cd frontend && npm test            # frontend components (Vitest + React Testing Library)
cd frontend && npm run test:e2e    # end-to-end in Microsoft Edge (Playwright)
cd frontend && npm run test:all    # everything, plus a dashboard in TestResults/dashboard.html
```

GitHub Actions runs the same checks on pushes to `main` and `prototype-v2` and on pull requests, and shows the dashboard as the run summary. The latest dashboard of the default branch is published at [trancemeli.github.io/JobMatch](https://trancemeli.github.io/JobMatch/). The application itself is not deployed.

Results and screenshots are documented in [test.md](test.md).

## Contributing

JobMatch is actively developed and open to contributions from anyone interested.

Whether it is bug fixing, a new feature, improved test coverage, or documentation improvements, pull requests are welcome.

If you are not sure where to start, open an issue and describe what you would like to work on, or ask a question.

### Pull Request

1. Fork the repository
2. Create a branch for your changes
3. Implement and test your changes
4. Open a pull request with a description of the changes and their motivation

## Roadmap

* Connecting a real mail service and deploying the application
* A view for handling reports
* Further job categories
* Comparing locations by distance instead of place name
* More detailed match explanations and category-specific weighting
* Extending the contact and application process after a match
* Extending the matching logic with additional profile and preference data

## License

This project is licensed under the MIT License.

For more information, see the `LICENSE` file.
