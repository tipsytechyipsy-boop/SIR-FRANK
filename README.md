# Sir Frank's Classroom

A class website where Sir Frank uploads homework, slides (PPT/PDF) and notes, and students view or download them.

- **3D landing page** (React Three Fiber): floating knowledge core, orbiting books, pencil, grad cap, atom and paper plane, mouse parallax
- **Students**: browse by Homework / Slides / Notes, search, filter by subject, preview PDFs, images and video in the browser, download anything, "Due soon" countdowns, and a "Mark done" checklist saved on their device
- **Sir Frank (admin only)**: password login, drag-and-drop uploads with a progress bar, homework due dates, links (Google Slides, YouTube…), pin to top, delete, a noticeboard for announcements, and download counts

## Run it locally

```powershell
npm install
copy .env.example .env   # then set ADMIN_PASSWORD in .env
npm run dev
```

Open http://localhost:5173. The teacher login is at `/admin` (also linked in the footer).
Locally, uploads are saved in `./data` (not committed to git).

## Deploy on Render

Render's free plan **wipes the server's disk on every deploy and restart**, so uploads are stored in
**MongoDB Atlas** (free 512 MB) instead.

1. **Create the database** at https://www.mongodb.com/cloud/atlas — make a free M0 cluster, add a database user,
   and under *Network Access* allow `0.0.0.0/0` (Render's IPs change). Copy the connection string
   (`mongodb+srv://…`).
2. **Push this repo to GitHub.**
3. On https://render.com choose **New → Blueprint**, pick this repo. It reads `render.yaml` and asks for:
   - `ADMIN_PASSWORD`: Sir Frank's login password (make it strong)
   - `MONGODB_URI`: the Atlas connection string

   `JWT_SECRET` is generated automatically. The username is `sirfrank` (change `ADMIN_USERNAME` to rename it).
4. Visit `https://<your-app>.onrender.com/api/health` — it should say `"storage":"mongodb"`.

> The free Render plan sleeps after ~15 minutes idle, so the first visit after a while takes ~30–60 seconds.

### Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `ADMIN_PASSWORD` | yes | Sir Frank's password |
| `ADMIN_USERNAME` | no | defaults to `sirfrank` |
| `JWT_SECRET` | in production | long random string; signs login sessions |
| `MONGODB_URI` | on Render | without it, files go to local disk |
| `MAX_UPLOAD_MB` | no | default 25 |

## Project layout

```
server/index.js     Express API: auth, uploads, resources, announcements; serves the built site
server/storage.js   MongoDB (GridFS) or local-disk storage
src/pages/          Home (3D landing), Resources, AdminLogin, AdminDashboard
src/components/     Hero3D scene, ResourceCard, PreviewModal
render.yaml         Render blueprint
```
