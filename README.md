<div align="center">

# 🎯 MDCAT Arena

### Practice smarter. Test under pressure. Walk into exam day ready.

A focused exam-preparation platform for **MDCAT**, **UET ECAT (Pre-Engineering)** and **NTS NAT-IE**, with subject-wise practice, timed mock examinations, detailed explanations and private performance analytics.

<br />

[![Live Demo](https://img.shields.io/badge/Live_Demo-mdcat--arena--zeta.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://entry-test-arena.vercel.app/)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

[**Live Demo**]((https://entry-test-arena.vercel.app/)) · [**Features**](#-features) · [**Getting Started**](#-getting-started) · [**Roadmap**](#-roadmap)

</div>

---

## 📖 Overview

Pakistan's admission tests reward students who practise consistently, understand *why* an answer is right, and have rehearsed under real exam conditions. **MDCAT Arena** brings all three together in one clean, distraction-free workspace.

Pick an exam track, drill a subject, read the explanation behind every question, then measure yourself in a timed mock exam. Every attempt is saved to your private account, so your progress is always visible.

---

## ✨ Features

| | Feature | What it does |
|---|---|---|
| 🧭 | **Multi-exam tracks** | Dedicated tracks for MDCAT, UET ECAT Pre-Engineering and NTS NAT-IE, each with its own subjects. |
| 📚 | **Subject-wise practice** | Answer, submit and instantly review. Only active, validated questions from the selected exam and subject are served. |
| 💡 | **Explanations for every question** | Learn the reasoning, not just the answer key. |
| ⏱️ | **Timed mock tests** | Full examination simulations that build speed, stamina and time management. |
| 📊 | **Performance analytics** | Track accuracy and progress across completed attempts. |
| 🗂️ | **Practice and mock history** | Revisit past sessions and results at any time. |
| 🔐 | **Private accounts** | Sign in to save attempts. Your statistics are visible only to you. |
| 👤 | **Profile** | Manage your account and preferences. |

---

## 🎓 Exam Tracks

| Track | Full name | Subjects |
|---|---|---|
| **MDCAT** | Medical and Dental College Admission Test | Biology · Chemistry · Physics · English · Logical Reasoning |
| **UET ECAT** | Engineering College Admission Test (Pre-Engineering) | Mathematics · Physics · Chemistry · English |
| **NTS NAT-IE** | National Testing Service, Intelligence and Engineering | English · Analytical · Quantitative · Physics · Chemistry · Mathematics |

> **Note:** MDCAT and ECAT content is live. NAT-IE subjects are scaffolded and marked *Questions coming soon*.

---

## 🧱 Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js (App Router) |
| **UI** | React |
| **Backend and database** | Supabase (PostgreSQL, Auth, Row Level Security) |
| **Hosting** | Vercel |

---

## 🗺️ App Routes

| Route | Purpose |
|---|---|
| `/` | Dashboard with performance summary and exam tracks |
| `/exams` | Browse exam tracks |
| `/exams/[exam]` | Subjects and mock exams for a track |
| `/subjects` | All subjects |
| `/practice` | Choose a subject to practise |
| `/practice/[subject]` | Practice session for a subject |
| `/practice/history` | Past practice attempts |
| `/mock-tests` | Timed mock examinations |
| `/mock-tests/history` | Past mock results |
| `/performance` | Analytics and progress |
| `/profile` | Account profile |
| `/login` | Authentication |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or later
- npm, pnpm or yarn
- A [Supabase](https://supabase.com/) project

### 1. Clone the repository

```bash
git clone https://github.com/Maryamf27/MDCAT-Arena.git
cd MDCAT-Arena
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> Never commit `.env.local`. Keep service-role keys server-side only.

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Build for production

```bash
npm run build
npm start
```

---

## 🔒 Security and Data Integrity

- **Private user data.** Attempts and statistics are scoped to the signed-in account.
- **Active-only delivery.** Only active questions for the chosen exam and subject are served to learners.
- **Validated question bank.** Questions are checked for structure, correct answer, explanation, curriculum (SLO) reference and difficulty before approval.

---

## 🛣️ Roadmap

- [x] MDCAT question bank with explanations
- [x] UET ECAT Pre-Engineering subjects
- [x] Practice sessions with instant review
- [x] Timed mock examinations
- [x] Practice and mock history
- [x] Performance dashboard
- [ ] NTS NAT-IE question banks
- [ ] Larger question banks across all subjects
- [ ] Topic-level weakness insights
- [ ] Bookmarks and review-later lists
- [ ] Leaderboards and study streaks

---

## 🤝 Contributing

Contributions, bug reports and feature ideas are welcome.

1. Fork the repository
2. Create a branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "Add your feature"`
4. Push the branch: `git push origin feature/your-feature`
5. Open a Pull Request

---

## 👩‍💻 Author

**Maryam**
GitHub: [@Maryamf27](https://github.com/Maryamf27)

---

<div align="center">

**If MDCAT Arena helps you, give it a ⭐ on GitHub.**

*Built to help students prepare with confidence.*

</div>
