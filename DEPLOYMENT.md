# LightMart Deployment Guide

## Deploy to Vercel

### Method 1: Vercel CLI (Recommended)

1. **Install Vercel CLI**:

   ```bash
   npm i -g vercel
   ```

2. **Login to Vercel**:

   ```bash
   vercel login
   ```

3. **Deploy from project root**:

   ```bash
   cd "d:\current project\light-mart\lightmart"
   vercel
   ```

4. **Follow the prompts**:
   - Set up and deploy? `Y`
   - Which scope? Select your account
   - Link to existing project? `N`
   - Project name: `lightmart` (or your preferred name)
   - In which directory? `./` (current directory)
   - Want to override settings? `N`

### Method 2: GitHub + Vercel Dashboard

1. **Push to GitHub**:

   ```bash
   git init
   git add .
   git commit -m "Initial commit: LightMart e-commerce site"
   git branch -M main
   git remote add origin https://github.com/yourusername/lightmart.git
   git push -u origin main
   ```

2. **Connect to Vercel**:
   - Go to [vercel.com](https://vercel.com)
   - Click "New Project"
   - Import your GitHub repository
   - Configure build settings:
     - Build Command: `npm run build`
     - Output Directory: `dist`
     - Install Command: `npm install`

### Environment Variables (Vercel Dashboard)

Add these in your Vercel project settings:

```
VITE_SITE_URL=https://your-project-name.vercel.app
```

### Custom Domain (Optional)

1. In Vercel dashboard, go to your project
2. Click "Domains" tab
3. Add your custom domain (e.g., lightmart.com)
4. Update DNS records as instructed

### SEO Configuration

After deployment, update these URLs in your code:

1. **Update sitemap.ts**:

   ```typescript
   const SITE_URL = "https://your-project-name.vercel.app";
   ```

2. **Update robots.txt**:

   ```
   Sitemap: https://your-project-name.vercel.app/sitemap.xml
   ```

3. **Update meta tags** in `__root.tsx`:
   ```typescript
   { property: "og:url", content: "https://your-project-name.vercel.app" },
   { rel: "canonical", href: "https://your-project-name.vercel.app" },
   ```

### Performance Optimizations

Your site includes:

- ✅ Optimized images
- ✅ Code splitting
- ✅ Lazy loading
- ✅ SEO meta tags
- ✅ Sitemap & robots.txt
- ✅ Responsive design
- ✅ Fast loading components

### Analytics Setup (Optional)

Add Google Analytics:

1. Get GA4 Measurement ID
2. Add to environment variables
3. Include tracking script in root layout

### Post-Deployment Checklist

- [ ] Test all pages load correctly
- [ ] Verify mobile responsiveness
- [ ] Check product pages
- [ ] Test search functionality
- [ ] Verify cart operations
- [ ] Test location selector
- [ ] Check SEO meta tags
- [ ] Submit sitemap to Google Search Console
- [ ] Test page speed with Google PageSpeed Insights

### Monitoring

- Monitor builds in Vercel dashboard
- Set up error tracking (Sentry, LogRocket)
- Monitor Core Web Vitals
- Track user analytics

## Support

For deployment issues:

- Vercel Docs: https://vercel.com/docs
- TanStack Start: https://tanstack.com/start
- Vite: https://vitejs.dev/
