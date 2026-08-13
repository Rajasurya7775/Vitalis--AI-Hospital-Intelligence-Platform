# 🏥 Vitalis — Smart Hospital Intelligence Platform

<div align="center">

![Vitalis Platform Banner](https://img.shields.io/badge/Vitalis-Smart%20Hospital%20Intelligence-0070F3?style=for-the-badge&logo=medscape&logoColor=white)
<br/>

[![Stack](https://img.shields.io/badge/Stack-MERN%20%2B%20TypeScript-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![Engine](https://img.shields.io/badge/Analytics-Deterministic%20Statistical%20Engine-8B5CF6?style=flat-square&logo=speedtest)](https://nodejs.org/)
[![AI](https://img.shields.io/badge/AI%20Layer-Google%20Gemini%20%7C%20OpenAI--Compatible-EC4899?style=flat-square&logo=google)](https://ai.google.dev/)
[![Database](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=flat-square&logo=mongodb)](https://www.mongodb.com/)
[![License](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](LICENSE)

**An enterprise-grade, full-stack Clinical & Operational Intelligence System featuring a deterministic statistical engine and a strictly grounded, tool-calling AI co-pilot.**

[Architecture](#-system-architecture--figma-canvas-diagram) • [How DB Works](#-how-the-database-actually-works) • [How AI Works](#-how-the-ai-actually-works) • [Procedure](#-end-to-end-operational-procedure) • [Math & Formulations](#-deterministic-analytics-engine--formulations) • [Quick Start](#-step-by-step-setup--quick-start)

</div>

---

## 🌟 Executive Summary & Core Philosophy

Traditional healthcare software either offers rigid reporting tools or relies on unstructured generative AI that can dangerously hallucinate clinical metrics. **Vitalis** solves this through a **strict architectural separation of concerns**:

```
 ┌────────────────────────────────────────────────────────────────────────────────────────────────┐
 │                                   VITALIS CORE PHILOSOPHY                                      │
 ├────────────────────────────────────────────────┬───────────────────────────────────────────────┤
 │ 1. Deterministic Analytics Engine (Zero-LLM)   │ 2. Grounded AI Reasoning Layer (Zero-DB)      │
 ├────────────────────────────────────────────────┼───────────────────────────────────────────────┤
 │ • Computes exact stats directly from MongoDB   │ • NEVER executes raw queries on MongoDB       │
 │ • Z-Score anomaly detection (2σ & 3σ bounds)   │ • NEVER invents patient counts or metrics     │
 │ • Least-Squares regression volume forecasting  │ • Interacts EXCLUSIVELY via sandboxed tools   │
 │ • Queueing-theory what-if capacity simulations │ • Synthesizes validated mathematical facts    │
 └────────────────────────────────────────────────┴───────────────────────────────────────────────┘
```

---

## 🎨 System Architecture & Figma Canvas Diagram

### 📐 Figma-Style System Canvas (Block Layout)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                          VITALIS SYSTEM CANVAS                                              │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                             │
│  [ CLIENT TIER : React 19 + TypeScript + Vite + Tailwind CSS ]                                              │
│  ┌───────────────────────────┬───────────────────────────┬───────────────────────────┬───────────────────┐  │
│  │ 📊 Executive Dashboard    │ 📈 Intelligence Sandbox   │ 🛏️ Live Bed Matrix         │ 🩺 EMR & SOAP     │  │
│  │ • Hospital Health Score   │ • Z-Score Anomaly Alerts  │ • Real-time status grid   │ • Patient Charts  │  │
│  │ • Real-time Load Indices  │ • What-If Simulators      │ • Ward & Room Filter      │ • Vitals Timeline │  │
│  │ • 14-Day Volume Trends    │ • Care Gap Detection      │ • Patient Bed Assignment  │ • Rx Safety Check │  │
│  └─────────────┬─────────────┴─────────────┬─────────────┴─────────────┬─────────────┴─────────┬─────────┘  │
│                │                           │                           │                       │            │
│                └───────────────────────────┼───────────────────────────┴───────────────────────┘            │
│                                            ▼ JSON / REST API + Bearer JWT                                   │
│  [ API GATEWAY TIER : Express.js Server + Auth Middlewares ]                                                │
│  ┌───────────────────────────────────────────────────────────────────────────────────────────────────────┐  │
│  │  • /api/auth          : JWT Token generation, bcrypt hashing & RBAC access gates                     │  │
│  │  • /api/hospital      : Relational CRUD for Departments, Doctors, Patients, Beds, Vitals, Records    │  │
│  │  • /api/intelligence  : Deterministic snapshot, simulations & AI capability endpoints                │  │
│  │  • /api/chat          : Stateless multi-turn conversational AI reasoning engine                       │  │
│  └──────────────┬─────────────────────────────────────────────────────────────┬──────────────────────────┘  │
│                 │                                                             │                             │
│                 │ Queries Live Data                                           │ Triggers Statistical Math   │
│                 ▼                                                             ▼                             │
│  [ STORAGE TIER : MongoDB Atlas ]                           [ DETERMINISTIC ENGINE : Pure Statistics ]      │
│  ┌─────────────────────────────────────────┐                ┌────────────────────────────────────────────┐  │
│  │  • Users & RBAC Credentials             │                │  • Multi-factor Load Index Formulations    │  │
│  │  • Departments & Doctor Rosters         │   Aggregates   │  • Z-Score Anomaly Detector (2σ / 3σ)      │  │
│  │  • Patients, Vitals & Medical Records   ├───────────────►│  • Least-Squares Volume & Wait Forecaster  │  │
│  │  • Real-time Bed Allocation Matrix      │   History      │  • Non-Linear Queueing What-If Simulator   │  │
│  │  • 80-Day Operational Daily Metrics     │                │  • Workflow Bottleneck & Care Gap Engine   │  │
│  │    Index: { metricDate: 1, dept: 1 }    │                └─────────────────────┬──────────────────────┘  │
│  └─────────────────────────────────────────┘                                      │                         │
│                                                                                   │ Emits Validated Facts   │
│                                                                                   ▼                         │
│  [ REASONING TIER : Grounded AI Layer (Gemini / OpenAI Compatible Engine) ]                                 │
│  ┌───────────────────────────────────────────────────────────────────────────────────────────────────────┐  │
│  │  • Zero-Hallucination Sandbox: Receives structured facts, cannot access database directly              │  │
│  │  • Autonomous Tool Dispatcher: [ get_hospital_health, get_anomalies, get_bottlenecks, get_forecast ]   │  │
│  │  • 4 Specialized Capabilities:                                                                        │  │
│  │    1. AI Smart Triage Intake           2. AI Doctor SOAP Co-Pilot & Drug Safety                       │  │
│  │    3. AI Executive Operations Briefing 4. AI Patient Plain-Language Medical Explainer                 │  │
│  └───────────────────────────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                                             │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 🔄 End-to-End Mermaid Architecture Flow

```mermaid
flowchart TD
    classDef client fill:#38bdf8,stroke:#0284c7,color:#0f172a,stroke-width:2px;
    classDef gateway fill:#34d399,stroke:#059669,color:#0f172a,stroke-width:2px;
    classDef engine fill:#a78bfa,stroke:#7c3aed,color:#0f172a,stroke-width:2px;
    classDef database fill:#fbbf24,stroke:#d97706,color:#0f172a,stroke-width:2px;
    classDef ai fill:#f472b6,stroke:#db2777,color:#0f172a,stroke-width:2px;

    subgraph ClientLayer ["🖥️ Client Layer (React 19 SPA)"]
        UI["Modern Glassmorphism UI\n(TanStack Router & Query)"]:::client
        ChatDrawer["AI Intelligence Drawer\n(Tool-Calling Chat)"]:::client
    end

    subgraph GatewayLayer ["🚪 API Gateway & Security"]
        Router["Express Route Dispatcher"]:::gateway
        Auth["JWT Auth & RBAC Gates\n(Admin | Doctor | Patient)"]:::gateway
    end

    subgraph DBLayer ["🗄️ Storage Layer (MongoDB Atlas)"]
        MDB[("MongoDB Collections\n• Users & Staff\n• Patients & Vitals\n• Beds & Appointments\n• 80-Day Daily Metrics")]:::database
    end

    subgraph EngineLayer ["⚙️ Deterministic Analytics Engine"]
        Stats["Statistical Aggregator\n(Mean, StdDev, Deltas)"]:::engine
        Anomaly["Z-Score Anomaly Engine\n(|z| ≥ 2σ Elevated, |z| ≥ 3σ Critical)"]:::engine
        Forecast["Least-Squares Linear Forecaster\n(14-Day Regression & Trend)"]:::engine
        Simulator["Queueing Simulation Sandbox\n(Capacity & Demand Shifts)"]:::engine
    end

    subgraph AILayer ["🧠 Grounded AI Reasoning Layer"]
        Gemini["Google Gemini / LLM Agent\n(System Rules & Sandboxing)"]:::ai
        ToolBridge["Structured Function Tools\n(Read-only Fact Interfaces)"]:::ai
    end

    %% Flow Connections
    UI <-->|HTTPS / JSON + JWT| Router
    ChatDrawer <-->|Tool Queries| Router
    Router <--> Auth
    Router <-->|Relational CRUD| MDB
    MDB -->|Time-Series Data| Stats
    Stats --> Anomaly
    Stats --> Forecast
    Stats --> Simulator
    EngineLayer -->|Validated Numeric Facts| Router
    Router <-->|Prompts & Tool Defs| Gemini
    Gemini <-->|Execute Function Tool| ToolBridge
    ToolBridge <-->|Read Facts Only| EngineLayer
```

---

## 📋 End-to-End Operational Procedure

Here is the exact step-by-step lifecycle of how Vitalis operates across clinical encounters, real-time analytics, and AI reasoning:

```mermaid
sequenceDiagram
    autonumber
    actor Patient as 👤 Patient
    actor Doctor as 👨‍⚕️ Doctor / Staff
    participant UI as 💻 Vitalis UI
    participant API as 🌐 Express API
    participant DB as 🗄️ MongoDB Atlas
    participant Engine as ⚙️ Deterministic Engine
    participant AI as 🧠 Grounded Gemini AI

    %% Step 1: Patient Intake
    Note over Patient,UI: Step 1: Symptom Intake & AI Smart Triage
    Patient->>UI: Enters symptoms (e.g. "Severe chest pain radiating to left arm")
    UI->>API: POST /api/intelligence/triage
    API->>AI: Evaluates symptoms against triage rules
    AI-->>API: JSON { urgency: "emergency", recommendedDepartment: "Emergency", redFlags: [...] }
    API-->>UI: Displays urgency banner & pre-visit instructions
    Patient->>UI: Books appointment with Emergency Department

    %% Step 2: Clinical Consultation
    Note over Doctor,DB: Step 2: Clinical Consultation & AI SOAP Co-Pilot
    Doctor->>UI: Inputs rough consultation notes & prescribes medication
    UI->>API: POST /api/intelligence/clinical-copilot
    API->>AI: Transforms notes into structured SOAP & verifies drug interactions
    AI-->>API: JSON { soap: { S, O, A, P }, medicationSafety: "safe" }
    Doctor->>UI: Confirms and signs clinical record
    UI->>API: POST /api/hospital/medical-records
    API->>DB: Persists Consultation Record & Updates Vitals

    %% Step 3: Deterministic Analytics Calculation
    Note over Engine,DB: Step 3: Deterministic Analytics & Metric Calculation
    Engine->>DB: Loads 80-day operational metrics history
    Engine->>Engine: Computes Load Indices, Z-Scores (2σ/3σ), and Bottlenecks
    Engine->>Engine: Computes Least-Squares Volume Forecast for next 24-48 hours

    %% Step 4: Grounded AI Co-Pilot Interaction
    Note over Doctor,AI: Step 4: Administrator / Doctor Grounded AI Reasoning
    Doctor->>UI: Asks "Why is the Emergency Department under strain today?"
    UI->>API: POST /api/chat { message: "Why is Emergency strained?" }
    API->>AI: Agent analyzes question & dispatches tool call `get_anomalies`
    AI->>API: tool_call `get_anomalies`
    API->>Engine: Fetches verified anomalies & statistics
    Engine-->>API: Returns { wait: 34min (+54%), z: 3.2σ, util: 88% }
    API->>AI: Feeds structured facts back to LLM
    AI-->>API: Generates grounded response quoting exact verified numbers
    API-->>UI: Renders factual explanation with zero hallucinations

    %% Step 5: What-If Capacity Simulation
    Note over Doctor,UI: Step 5: What-If Capacity Simulation
    Doctor->>UI: Simulates +25% appointment volume & -10% bed capacity
    UI->>API: POST /api/intelligence/simulate
    API->>Engine: Calculates queueing pressure & new department load indices
    Engine-->>API: Returns simulated wait time, occupancy & bottleneck departments
    API-->>UI: Visualizes risk heatmap and capacity constraints
```

---

## 🗄️ How the Database Actually Works

Vitalis leverages **MongoDB Atlas** with **Mongoose ODM** configured for strict validation, relational integrity, and high-performance indexing.

```mermaid
erDiagram
    USER ||--o{ DOCTOR : "has profile"
    USER ||--o{ PATIENT : "has profile"
    USER ||--o{ CHAT_MESSAGE : "owns"
    DEPARTMENT ||--o{ DOCTOR : "employs"
    DEPARTMENT ||--o{ BED : "contains"
    DEPARTMENT ||--o{ APPOINTMENT : "hosts"
    DEPARTMENT ||--o{ OPERATIONAL_METRIC : "aggregates"
    PATIENT ||--o{ APPOINTMENT : "books"
    PATIENT ||--o{ MEDICAL_RECORD : "possesses"
    PATIENT ||--o{ PRESCRIPTION : "receives"
    PATIENT ||--o{ VITALS : "records"
    PATIENT ||--o| BED : "occupies"
    DOCTOR ||--o{ APPOINTMENT : "conducts"
    DOCTOR ||--o{ MEDICAL_RECORD : "authors"
    DOCTOR ||--o{ PRESCRIPTION : "prescribes"

    USER {
        ObjectId _id PK
        string email UK
        string passwordHash
        string fullName
        string role "admin | doctor | patient"
        string title
    }

    DEPARTMENT {
        ObjectId _id PK
        string name
        string code UK "EMR | GEN | CAR | ORT | PED | LAB"
        number dailyCapacity
    }

    DOCTOR {
        ObjectId _id PK
        ObjectId user FK
        string fullName
        string specialty
        ObjectId department FK
        number consultationMinutes
    }

    PATIENT {
        ObjectId _id PK
        ObjectId user FK
        string mrn UK "Medical Record Number"
        string fullName
        date dob
        string gender "male | female | other"
        string bloodGroup
        string phone
    }

    BED {
        ObjectId _id PK
        string bedNumber
        string room
        string ward
        ObjectId department FK
        string status "available | occupied | cleaning"
        ObjectId patient FK
    }

    APPOINTMENT {
        ObjectId _id PK
        ObjectId patient FK
        ObjectId doctor FK
        ObjectId department FK
        date scheduledAt
        string status "scheduled | checked_in | in_progress | completed | cancelled"
        string reason
        number waitMinutes
    }

    MEDICAL_RECORD {
        ObjectId _id PK
        ObjectId patient FK
        ObjectId doctor FK
        string recordType "consultation | investigation | follow_up | admission | discharge"
        string title
        string summary "SOAP formatted"
    }

    PRESCRIPTION {
        ObjectId _id PK
        ObjectId patient FK
        ObjectId doctor FK
        string medication
        string dosage
        string frequency
        string duration
        boolean active
    }

    VITALS {
        ObjectId _id PK
        ObjectId patient FK
        ObjectId recordedBy FK
        number temperatureC
        number heartRate
        number systolic
        number diastolic
        number spo2
        number respiratoryRate
        date recordedAt
    }

    OPERATIONAL_METRIC {
        ObjectId _id PK
        string metricDate "YYYY-MM-DD"
        ObjectId department FK
        number appointmentsCount
        number cancellations
        number avgWaitMinutes
        number bedOccupancyPct
        number doctorUtilizationPct
    }

    CHAT_MESSAGE {
        ObjectId _id PK
        ObjectId user FK
        string conversationId
        string role "user | assistant"
        string content
        mixed facts
    }
```

### ⚡ Key Database Design Principles

1. **Compound Index Optimization**:
   The `OperationalMetric` collection has a compound unique index on `{ metricDate: 1, department: 1 }`. This allows instantaneous querying of 80-day time-series data for any hospital department without table scans.
2. **Strict Identity Isolation**:
   Every patient record is scoped to `Patient.findOne({ user: req.user.id })`. Patients can strictly never access other records or departmental aggregates.
3. **High-Fidelity Database Seeder (`server/src/seed.js`)**:
   Generates **80+ days** of realistic operational metrics, 30 patients, 8 specialized doctors, 6 hospital departments, 18 bed allocations, longitudinal vitals timelines, and intentionally placed statistical anomalies to validate the intelligence engine.

---

## 🧠 How the AI Actually Works

```
 ┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
 │                              GROUNDED AI AGENT EXECUTION LIFECYCLE                                     │
 ├────────────────────────────────────────────────────────────────────────────────────────────────────────┤
 │                                                                                                        │
 │   1. USER PROMPT: "What is causing the surge in Cardiology waiting times?"                             │
 │         │                                                                                              │
 │         ▼                                                                                              │
 │   2. LLM SYSTEM PROMPT (Strict Grounding Rules):                                                       │
 │      "You are the reasoning layer of a hospital operations intelligence engine.                        │
 │       You receive VALIDATED STRUCTURED FACTS produced by deterministic analytics ONLY through tools.   │
 │       Never invent numbers. Never query the database directly. Always call a tool first."              │
 │         │                                                                                              │
 │         ▼                                                                                              │
 │   3. AUTONOMOUS TOOL DISPATCH (Function Calling):                                                      │
 │      LLM generates structured tool invocation: `list_department_stats()` & `get_anomalies()`           │
 │         │                                                                                              │
 │         ▼                                                                                              │
 │   4. SANDBOX TOOL EXECUTION (`server/src/lib/intelligence.js`):                                        │
 │      • Reads exact numbers from memory/database                                                        │
 │      • Computes z-score, utilization delta (+18%), wait time delta (+42%)                              │
 │      • Returns validated JSON payload to the model                                                     │
 │         │                                                                                              │
 │         ▼                                                                                              │
 │   5. GROUNDED SYNTHESIS (Zero Hallucination):                                                          │
 │      The AI synthesizes the facts into a concise operational diagnosis citing the exact numbers.       │
 │                                                                                                        │
 └────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 🛠️ Sandboxed Tool Interfaces (`server/src/lib/ai.js`)

| Tool Function | Purpose | Data Source |
| :--- | :--- | :--- |
| `get_hospital_health` | Calculates composite hospital score & operational status | Deterministic load aggregator |
| `list_department_stats` | Returns current vs baseline metrics & load indices | 5-day window vs 75-day baseline |
| `get_anomalies` | Detects statistical outliers exceeding $2\sigma$ or $3\sigma$ | Gaussian Z-Score engine |
| `get_bottleneck` | Identifies the primary constrained stage in the clinical flow | Multi-stage load index evaluator |
| `get_forecast` | Computes tomorrow's projected patient volume & confidence | Least-squares linear regression |
| `get_care_gaps` | Identifies diagnostic tests without follow-up doctor consults | Relational workflow scan |
| `run_simulation` | Simulates load under appointment, doctor, or bed capacity shifts | Non-linear queueing model |

### 🤖 4 Specialized AI Capabilities

1. **AI Smart Triage (`/api/intelligence/triage`)**:
   Intakes patient natural-language symptoms and categorizes urgency (`emergency` | `urgent` | `routine`), recommends the most relevant department, and flags immediate red-flag warnings.
2. **AI Clinical Documentation & Safety Co-Pilot (`/api/intelligence/clinical-copilot`)**:
   Transforms doctors' shorthand notes into professional SOAP notes while scanning newly prescribed drugs against existing patient medications to detect potential contraindications.
3. **AI Executive Operations Briefing (`/api/intelligence/briefing`)**:
   Synthesizes the daily deterministic metrics into an executive-ready leadership brief outlining bottlenecks, critical areas, and immediate staffing actions.
4. **AI Patient Plain-Language Explainer (`/api/intelligence/patient-explain`)**:
   Translates complex clinical terminology (e.g. *"LVEF 55%, mild aortic valve regurgitation"*) into reassuring, easily understandable language for patients.

---

## ⚙️ Deterministic Analytics Engine & Formulations

The intelligence engine in `server/src/lib/intelligence.js` contains **zero generative AI**; it is built purely on mathematical and statistical principles.

### 1. Composite Department Load Index Formulation

$$\text{LoadIndex} = 0.45 \times U_{\text{doc}} + 0.25 \times O_{\text{bed}} + 0.30 \times \min\left(100, \frac{W_{\text{avg}}}{45} \times 100\right)$$

Where:
- $U_{\text{doc}}$ = Clinician utilization percentage ($0-100\%$)
- $O_{\text{bed}}$ = Bed occupancy percentage ($0-100\%$)
- $W_{\text{avg}}$ = Average patient waiting time in minutes (normalized against a 45-minute baseline ceiling)

### 2. Gaussian Z-Score Anomaly Detection

$$z = \frac{\bar{x}_{\text{recent}} - \mu_{\text{baseline}}}{\sigma_{\text{baseline}}}$$

$$\text{Severity} = \begin{cases} \text{Critical}, & \text{if } |z| \ge 3 \text{ or } |\Delta\%| \ge 35\% \\ \text{Elevated}, & \text{if } |z| \ge 2 \text{ or } |\Delta\%| \ge 20\% \\ \text{Normal}, & \text{otherwise} \end{cases}$$

### 3. Least-Squares Linear Regression Forecasting (14-Day Window)

$$\text{Slope } (m) = \frac{\sum_{i=1}^n (x_i - \bar{x})(y_i - \bar{y})}{\sum_{i=1}^n (x_i - \bar{x})^2}$$

$$\text{Projected Volume } (\hat{y}_{n+1}) = \bar{y} + m(x_{n+1} - \bar{x}) \pm \text{Residual}$$

$$\text{Residual Standard Error} = \sqrt{\frac{1}{n}\sum_{i=1}^n (y_i - \hat{y}_i)^2}$$

### 4. Non-Linear Queueing Capacity Simulation

When staff availability decreases or patient demand increases, waiting time degrades super-linearly:

$$\text{Demand-to-Capacity Ratio } (R) = \frac{1 + \frac{\Delta_{\text{appointments}}}{100}}{\max\left(0.4, 1 + \frac{\Delta_{\text{doctors}}}{100}\right)}$$

$$\text{Simulated Wait} = W_{\text{current}} \times R^{1.35} \times \text{Pressure Factor}$$

---

## 👥 Role-Based Access Control (RBAC) Matrix

| Feature / Route | 👑 Administrator | 👨‍⚕️ Doctor | 👤 Patient |
| :--- | :---: | :---: | :---: |
| **System Health & Load Gauge** | ✅ Full Access | ✅ Full Access | ❌ Restricted |
| **Z-Score Anomaly & Bottlenecks** | ✅ Full Access | ✅ Full Access | ❌ Restricted |
| **What-If Capacity Simulator** | ✅ Full Access | ✅ Full Access | ❌ Restricted |
| **AI Executive Briefing Generator** | ✅ Full Access | ❌ Restricted | ❌ Restricted |
| **Live Bed Matrix Management** | ✅ Read / Write | ✅ Read Only | ❌ Restricted |
| **Staff & Doctor Roster Management**| ✅ Read / Write | ✅ Read Only | ❌ Restricted |
| **EMR & Patient Directory** | ✅ Read / Write | ✅ Read / Write | ❌ Restricted |
| **Clinical SOAP Co-Pilot & Rx** | ✅ Full Access | ✅ Full Access | ❌ Restricted |
| **AI Smart Triage & Symptom Intake**| ✅ Full Access | ✅ Full Access | ✅ Full Access |
| **Personal Appointment Booking** | ✅ Full Access | ✅ Full Access | ✅ Own Only |
| **Personal Vitals & EMR History** | ✅ Full Access | ✅ Full Access | ✅ Own Only |
| **AI Plain-Language Explainer** | ✅ Full Access | ✅ Full Access | ✅ Full Access |

---

## 📂 Project Directory Structure

```text
vitalis/
├── server/                     # Backend Source Code (Express + MongoDB)
│   ├── src/
│   │   ├── lib/
│   │   │   ├── ai.js           # Grounded AI Prompts, Tools & Gemini Agent Loops
│   │   │   ├── context.js      # Time-Series Metric Loader & Data Formatter
│   │   │   └── intelligence.js # Pure Deterministic Statistical Engine
│   │   ├── middleware/
│   │   │   └── auth.js         # JWT Verification & Role-Based Access Gates
│   │   ├── models/
│   │   │   └── index.js        # 11 Mongoose Data Schemas & Relational Models
│   │   ├── routes/
│   │   │   ├── auth.routes.js         # Authentication & Token Issuance
│   │   │   ├── chat.routes.js         # Multi-turn Tool-Calling AI Chat
│   │   │   ├── hospital.routes.js     # Hospital Relational CRUD Endpoints
│   │   │   └── intelligence.routes.js # Deterministic Analytics & AI Endpoints
│   │   ├── db.js               # MongoDB Connection Handler
│   │   ├── index.js            # Express Server Entry Point
│   │   └── seed.js             # 80-Day Database Seeder (~1,000 records)
│   ├── .env.example            # Backend Environment Variables Template
│   ├── Dockerfile              # Production Container Deployment
│   └── package.json            # Backend Dependencies & Scripts
│
├── src/                        # Frontend Source Code (React 19 SPA)
│   ├── components/             # Reusable UI & Widget Components
│   │   ├── ui/                 # Radix UI + Tailwind Design System Primitives
│   │   ├── app-shell.tsx       # Navigation Sidebar & Topbar Shell
│   │   ├── intelligence-ui.tsx # Analytics Cards, Anomaly Badges & Simulators
│   │   └── notification-bell.tsx # Real-time Alert Drawer
│   ├── hooks/                  # Custom React Hooks (e.g. use-mobile)
│   ├── lib/                    # Axios API Client & TypeScript Type Definitions
│   ├── routes/                 # TanStack Router File-Based Routing
│   │   ├── _authenticated/     # Protected Views (Dashboard, Beds, Staff, Patients)
│   │   │   ├── appointments.tsx# Appointment Schedule & Status
│   │   │   ├── beds.tsx        # Interactive Ward Bed Management Grid
│   │   │   ├── book.tsx        # Patient Booking & Smart Triage Intake
│   │   │   ├── dashboard.tsx   # Operational Health & Real-time Metrics
│   │   │   ├── intelligence.tsx# Deep Statistical Analytics & Simulations
│   │   │   ├── patients.$patientId.tsx # Comprehensive Patient EMR Chart
│   │   │   ├── patients.index.tsx      # Patient Directory Table
│   │   │   ├── route.tsx       # Authenticated Layout Wrapper
│   │   │   └── staff.tsx       # Doctor Rosters & Department Staffing
│   │   ├── __root.tsx          # Root Layout & Sonner Toast Container
│   │   ├── auth.tsx            # Login & Registration Portal
│   │   └── index.tsx           # Public Platform Landing Page
│   ├── main.tsx                # Client Entry Point
│   ├── router.tsx              # TanStack Router Engine Config
│   └── styles.css              # Tailwind CSS Base & Glassmorphic Utilities
│
├── public/                     # Static Assets, Icons & Robots.txt
├── .env.example                # Frontend Environment Variables Template
├── .gitignore                  # Unified Workspace Git Ignore Rules
├── package.json                # Frontend Dependencies & Scripts
├── tsconfig.json               # TypeScript Configuration
└── vite.config.ts              # Vite 8 Build Configuration
```

---

## 🚀 Step-by-Step Setup & Quick Start

### 📋 Prerequisites
- **Node.js**: v18.0.0 or higher
- **MongoDB**: Local MongoDB instance or free MongoDB Atlas URI
- **Google Gemini API Key**: [Get free key here](https://aistudio.google.com/) *(or any OpenAI-compatible API key)*

---

### 1️⃣ Step 1: Set Up Backend Server

1. Open a terminal and navigate to the `server/` directory:
   ```bash
   cd server
   ```

2. Copy the environment configuration template:
   ```bash
   cp .env.example .env
   ```

3. Open `server/.env` and update your settings:
   ```ini
   PORT=4000
   CORS_ORIGIN=http://localhost:5173
   
   # MongoDB Connection String (Atlas or Local)
   MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/vitalis?retryWrites=true&w=majority
   
   # Auth JWT Configuration
   JWT_SECRET=vitalis-smart-hospital-secret-key-2026
   JWT_EXPIRES_IN=7d
   
   # Google Gemini AI Configuration
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-flash-latest
   ```

4. Install server dependencies:
   ```bash
   npm install
   ```

5. **Seed the database** (Generates 80 days of metrics, patients, doctors, beds, and anomalies):
   ```bash
   npm run seed
   ```

6. Start the backend development server:
   ```bash
   npm run dev
   ```
   > 🚀 Backend will be live at `http://localhost:4000`.

---

### 2️⃣ Step 2: Set Up Frontend Application

1. Open a new terminal in the project root directory:
   ```bash
   cd ..
   ```

2. Copy the frontend environment configuration:
   ```bash
   cp .env.example .env
   ```

3. Ensure `VITE_API_URL` points to your backend:
   ```ini
   VITE_API_URL=http://localhost:4000
   ```

4. Install frontend dependencies:
   ```bash
   npm install
   ```

5. Start the Vite development server:
   ```bash
   npm run dev
   ```
   > 🌐 Open your browser at `http://localhost:5173`.

---

## 🔑 Demo Accounts (Pre-configured via Seeder)

The database seeder automatically configures 3 distinct role profiles with full sample datasets:

| Role | Email | Password | Primary Capabilities |
| :--- | :--- | :--- | :--- |
| 👑 **Administrator** | `admin@hospital.demo` | `Vitalis!2026` | Full platform control, simulations, executive briefings, bed/staff management |
| 👨‍⚕️ **Doctor** | `doctor@hospital.demo` | `Vitalis!2026` | Clinical charts, SOAP notes, drug safety checks, vitals logging, analytics |
| 👤 **Patient** | `patient@hospital.demo` | `Vitalis!2026` | Smart triage intake, appointment booking, personal vitals, AI medical explainer |

---

## 📡 RESTful API Reference Map

### 🔐 Authentication (`/api/auth`)
- `POST /api/auth/register` — Create user account (`email`, `password`, `fullName`, `role`).
- `POST /api/auth/login` — Authenticate and receive signed JWT token.
- `GET /api/auth/me` — Verify current session and retrieve profile.

### 🏥 Hospital Management (`/api/hospital`)
- `GET /api/hospital/departments` — List all hospital departments with baseline capacities.
- `GET /api/hospital/doctors` — List all doctors with specialty and department relations.
- `GET /api/hospital/patients` — List patients (Staff only) or view own profile (Patient).
- `GET /api/hospital/beds` — Real-time bed occupancy grid and ward allocations.
- `PATCH /api/hospital/beds/:id` — Update bed status (`available`, `occupied`, `cleaning`).
- `GET /api/hospital/appointments` — List active appointments with wait times.
- `POST /api/hospital/appointments` — Schedule new consultation appointment.
- `GET /api/hospital/medical-records` — List medical history and SOAP consultation entries.
- `POST /api/hospital/medical-records` — Create clinical record with diagnosis & plan.
- `POST /api/hospital/vitals` — Log biometric vital signs (Heart rate, BP, SpO2, Temp).

### ⚙️ Intelligence & Analytics (`/api/intelligence`)
- `GET /api/intelligence` — Full deterministic snapshot (Z-scores, bottlenecks, 14-day forecasts, load indices).
- `POST /api/intelligence/simulate` — Run what-if queueing capacity simulations.
- `POST /api/intelligence/explain` — Grounded AI narration of a specific statistical fact.
- `POST /api/intelligence/triage` — AI-assisted symptom intake and urgency classification.
- `POST /api/intelligence/clinical-copilot` — AI SOAP note formatting and drug interaction checker.
- `POST /api/intelligence/briefing` — Generate AI Executive Operations Daily Briefing.
- `POST /api/intelligence/patient-explain` — Translate complex medical records into plain language.

### 💬 Grounded AI Chat (`/api/chat`)
- `POST /api/chat` — Multi-turn conversational AI reasoning engine using deterministic tool calls.
- `GET /api/chat/conversations/:id` — Retrieve conversational history and referenced fact payloads.

---

## 🛡️ License

This project is open-source and distributed under the **MIT License**.
