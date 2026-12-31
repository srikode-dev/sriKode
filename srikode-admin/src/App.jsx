import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, useEffect } from "react";
import { Toaster } from "sonner";
import ConfirmHost from "./components/ui/ConfirmHost.jsx";

// Components
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

// Pages: each one is downloaded only when it is first opened, so the admin starts faster
import Login from "./pages/Login.jsx";
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const Blogs = lazy(() => import("./pages/Blogs.jsx"));
const BlogEditor = lazy(() => import("./pages/BlogEditor.jsx"));
const BulkImport = lazy(() => import("./pages/BulkImport.jsx"));
const ImageStudio = lazy(() => import("./pages/ImageStudio.jsx"));
const Social = lazy(() => import("./pages/Social.jsx"));
const Videos = lazy(() => import("./pages/Videos.jsx"));
const NewsletterHub = lazy(() => import("./pages/NewsletterHub.jsx"));
const Inbox = lazy(() => import("./pages/Inbox.jsx"));
const Security = lazy(() => import("./pages/Security.jsx"));
const MyProfile = lazy(() => import("./pages/MyProfile.jsx"));
const CmsFestivals = lazy(() => import("./pages/cms/CmsFestivals.jsx"));
const ContentCheck = lazy(() => import("./pages/ContentCheck.jsx"));
const Calendar = lazy(() => import("./pages/Calendar.jsx"));

// CMS Individual Section Pages
const CmsStats = lazy(() => import("./pages/cms/CmsStats.jsx"));
const CmsAds = lazy(() => import("./pages/cms/CmsAds.jsx"));
const CmsSocialCard = lazy(() => import("./pages/cms/CmsSocialCard.jsx"));
const CmsContact = lazy(() => import("./pages/cms/CmsContact.jsx"));
const CmsTheme = lazy(() => import("./pages/cms/CmsTheme.jsx"));
const CmsProfile = lazy(() => import("./pages/cms/CmsProfile.jsx"));

// Store check auth trigger
import useAuthStore from "./store/authStore.js";

export default function App() {
  const { checkAuth } = useAuthStore();

  // Run session check on initial mount
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <>
      <Toaster position="bottom-right" duration={3500} />
      <ConfirmHost />
      <BrowserRouter>
      <Routes>
        {/* Public Login Route */}
        <Route path="/login" element={<Login />} />

        {/* Protected Dashboard Workspace */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          {/* Main Dashboard home stats */}
          <Route index element={<Dashboard />} />
          
          <Route path="analytics" element={<Analytics />} />
          <Route path="traffic" element={<Navigate to="/analytics" replace />} />
          <Route path="security" element={<Security />} />
          <Route path="profile" element={<MyProfile />} />

          {/* Blogs CRUD routes */}
          <Route path="blogs" element={<Blogs />} />
          <Route path="blogs/new" element={<BlogEditor />} />
          <Route path="blogs/bulk" element={<BulkImport />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="content-check" element={<ContentCheck />} />
          <Route path="images" element={<ImageStudio />} />
          <Route path="social" element={<Social />} />
          <Route path="blogs/edit/:id" element={<BlogEditor />} />

          {/* Cached YouTube Video feeds */}
          <Route path="videos" element={<Videos />} />

          {/* Guest Comments moderation */}
          <Route path="inbox" element={<Inbox />} />
          <Route path="comments" element={<Navigate to="/inbox?tab=comments" replace />} />

          {/* Contact inquiries inbox */}
          <Route path="contacts" element={<Navigate to="/inbox" replace />} />

          {/* Newsletter subscribers */}
          <Route path="newsletter" element={<NewsletterHub />} />

          {/* CMS & UI Individual Section Pages */}
          <Route path="cms" element={<Navigate to="/cms/stats" replace />} />
          <Route path="cms/sections" element={<Navigate to="/cms/stats" replace />} />
          <Route path="cms/stats" element={<CmsStats />} />
          <Route path="cms/ads" element={<CmsAds />} />
          <Route path="cms/sponsors" element={<Navigate to="/cms/ads?tab=sponsors" replace />} />
          <Route path="cms/social-card" element={<CmsSocialCard />} />
          <Route path="cms/newsletter" element={<Navigate to="/newsletter?tab=signup" replace />} />
          <Route path="cms/profile" element={<CmsProfile />} />
          <Route path="cms/about" element={<Navigate to="/cms/profile" replace />} />
          <Route path="cms/contact" element={<CmsContact />} />
          <Route path="cms/theme" element={<CmsTheme />} />
          <Route path="cms/festivals" element={<CmsFestivals />} />
          <Route path="cms/adsense" element={<Navigate to="/cms/ads?tab=adsense" replace />} />
          <Route path="cms/author" element={<Navigate to="/cms/profile?tab=author" replace />} />
        </Route>

        {/* Wildcard Fallback redirection */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </>
  );
}
