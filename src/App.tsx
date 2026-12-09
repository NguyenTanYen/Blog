import { lazy, Suspense } from 'react';
import { Route, Routes, useParams } from 'react-router-dom';
import Layout from './components/Layout';
import AdminRoute from './components/AdminRoute';
import Spinner from './components/Spinner';
import Home from './pages/Home';
import PostDetail from './pages/PostDetail';
import ProfilePage from './pages/ProfilePage';
import NotFound from './pages/NotFound';

// Trang admin chỉ tải khi cần => người đọc không phải tải code quản trị
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminPosts = lazy(() => import('./pages/admin/AdminPosts'));
const PostEditor = lazy(() => import('./pages/admin/PostEditor'));
const AdminComments = lazy(() => import('./pages/admin/AdminComments'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminTags = lazy(() => import('./pages/admin/AdminTags'));

/** key theo id để editor reset hoàn toàn khi chuyển từ "bài mới" sang "sửa bài" */
function PostEditorRoute() {
  const { id } = useParams();
  return <PostEditor key={id ?? 'new'} id={id} />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="bai-viet/:slug" element={<PostDetail />} />
        <Route path="ho-so" element={<ProfilePage />} />
        <Route
          path="admin"
          element={
            <AdminRoute>
              <Suspense fallback={<Spinner />}>
                <AdminLayout />
              </Suspense>
            </AdminRoute>
          }
        >
          <Route index element={<AdminPosts />} />
          <Route path="bai-viet/moi" element={<PostEditorRoute />} />
          <Route path="bai-viet/:id" element={<PostEditorRoute />} />
          <Route path="binh-luan" element={<AdminComments />} />
          <Route path="nguoi-dung" element={<AdminUsers />} />
          <Route path="the" element={<AdminTags />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
