# Blog Việt

A personal blog platform built with React + TypeScript + Vite, deployed on Vercel, with backend services from Supabase.

## 📖 Overview

**Blog Việt** is a personal blogging platform where users can:

- Read published articles with Markdown formatting
- Comment on posts (with optional anonymous mode)
- Admin users can manage posts, comments, and users
- Authentication via Google OAuth

The architecture follows a **client-side only** approach with security enforced at the database level (Row Level Security in Supabase).

## 🏗️ Architecture

```text
Browser ──► Vercel (React + Vite, static site)
              │  supabase-js (anon key)
              ▼
        Supabase
        ├─ Auth: Google OAuth (login required to comment)
        ├─ Postgres: posts, post_images, comments, profiles (with RLS)
        └─ Storage: bucket "post-images" (images for articles)
```

## 📋 Key Security Points

- **Anon key is public** — anyone can call the API directly
- **All data protection via Supabase RLS policies** — security lives in the database, not the frontend
- **Google OAuth required** for commenting (prevents spam)
- **Admin capabilities** fully enforced via database functions and triggers

## 🛠️ Tech Stack

| Component | Technology |
|-----------|------------|
| **Frontend** | React 18, TypeScript, Vite, React Router |
| **Hosting** | Vercel (free Hobby tier, auto-deploy on `git push`) |
| **Backend** | Supabase (PostgreSQL + Auth + Storage) |
| **Database** | PostgreSQL with Row Level Security (RLS) |
| **Styling** | Custom CSS with CSS variables, light/dark mode support |
| **Markdown** | react-markdown + remark-gfm |

## ⚙️ Local Development

### Prerequisites

- Node.js (v18+ recommended)
- Supabase project
- Google OAuth configuration

### Setup Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/NguyenTanYen/Blog.git
   cd Blog
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   - Copy `.env.example` to `.env`
   - Fill in your Supabase credentials:
     ```
     VITE_SUPABASE_URL=https://your-project-ref.supabase.co
     VITE_SUPABASE_ANON_KEY=your-anon-publishable-key
     ```
   - **Never commit `.env` to version control** — it contains sensitive keys

4. **Set up Google OAuth**
   - Create OAuth client ID in Google Cloud Console
   - Configure redirect URIs in Supabase:
     - Development: `http://localhost:5173/**`
     - Production: `https://your-app.vercel.app/**`

5. **Run development server**
   ```bash
   npm run dev
   # Opens at http://localhost:5173
   ```

6. **Create admin account**
   - Log in via Google once
   - Run in Supabase SQL Editor (replace with your email):
     ```sql
     update public.profiles set role = 'admin' where email = 'your-email@gmail.com';
     ```

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server (Vite) |
| `npm run build` | Build for production (TypeScript + Vite) |
| `npm run preview` | Preview production build locally |

## 🚀 Deployment to Vercel

### Method 1: GitHub Auto-Deploy (Recommended)

1. **Push code to GitHub**
   ```bash
   git init
   git add . git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<username>/blog-viet.git
   git push -u origin main
   ```

2. **Create Vercel Project**
   - Go to https://vercel.com and log in with GitHub
   - Click "Add New" → "Import Project" → select your repo
   - Vercel will automatically detect Vite framework

3. **Configure Environment Variables** (in Vercel Dashboard)
   - `VITE_SUPABASE_URL` — your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — your Supabase anon key
   - (Optional) `VITE_SITE_NAME`, `VITE_SITE_TAGLINE`

4. **Configure Supabase for Production**
   - Go to Supabase → Authentication → URL Configuration
   - Add your Vercel domain:
     - **Site URL**: `https://<your-app>.vercel.app`
     - **Redirect URLs**: `https://<your-app>.vercel.app/**`

5. **Deploy**
   - Vercel will auto-detect Vite and build
   - First deploy may take ~1-2 minutes
   - Subsequent pushes deploy automatically

### Method 2: Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Login and link project
vercel login
vercel link

# Deploy
vercel
```

## 📁 Project Structure

```
Blog_viet/
├── .env.example           # Environment variables template (NOT committed)
├── .gitignore             # Git ignore rules
├── index.html             # HTML entry point
├── package.json           # Dependencies and scripts
├── vite.config.ts         # Vite configuration
├── tsconfig.json          # TypeScript config
├── supabase/
│   ├── schema.sql         # Complete DB schema (run once)
│   └── migrations/        # Additional migrations
├── src/
│   ├── lib/               # Supabase client, upload helpers, format functions
│   ├── contexts/AuthContext.tsx  # Google auth, profile, isAdmin
│   ├── components/        # UI components (Layout, CommentSection, Gallery, etc.)
│   ├── pages/             # Page components (Home, PostDetail, Profile, Admin)
│   │   └── admin/         # Admin-only pages (Posts, Comments, Users, Tags)
│   ├── types.ts           # TypeScript interfaces
│   └── config.ts          # Site configuration (name, tagline)
├── src/index.css          # Global CSS with variables + dark mode
├── vercel.json            # Vercel deployment config (optional)
└── README.md              # This file
```

## 📦 What's Included

✅ **Complete blog functionality:**
- Post creation/editing with Markdown editor
- Image upload (cover photos, inline images, gallery albums)
- Comment system with anonymous option
- Rate limiting (1 comment per 30 seconds per user)
- Full-text search on articles
- Tag/category system

✅ **Admin panel:**
- Manage all posts (draft/published status)
- Moderate comments (hide/show, edit, delete)
- User management (ban/unban, rename)
- Tag/Category management

✅ **User features:**
- Google OAuth login
- Profile page with display name editing
- Anonymous commenting option
- Responsive design (mobile-friendly)
- Dark mode support

✅ **Developer experience:**
- TypeScript throughout
- Vite HMR for fast development
- ESBuild-powered production build
- Comprehensive CSS with CSS variables
- Responsive breakpoints

## 🚫 What's NOT Included (by design)

- ❌ **Service role key** — never commit this to repo
- ❌ **Real `.env` file** — only `.env.example` is tracked
- ❌ **Database backups** — managed via Supabase dashboard
- ❌ **User passwords** — handled by Supabase Auth

## 📄 License

This project is open source. See the repository for license details.

## 🙏 Acknowledgments

- [Supabase](https://supabase.com) for backend infrastructure
- [Vercel](https://vercel.com) for hosting
- [React](https://reactjs.org) and [TypeScript](https://www.typescriptlang.org) ecosystem