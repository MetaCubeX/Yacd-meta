import { Suspense } from 'react';
import {
  HashRouter,
  Navigate,
  Route,
  RouteObject,
  Routes,
  useLocation,
  useRoutes,
} from 'react-router-dom';

import SideBar from '~/app/SideBar';
import { Head } from '~/components/shared/Head';
import Loading from '~/components/shared/Loading';

import BackendPage from '../pages/BackendPage';
import ConfigPage from '../pages/ConfigPage';
import ConnectionsPage from '../pages/ConnectionsPage';
import HomePage from '../pages/HomePage';
import LogsPage from '../pages/LogsPage';
import ProxiesPage from '../pages/ProxiesPage';
import RulesPage from '../pages/RulesPage';
import StyleGuidePage from '../pages/StyleGuidePage';

import APIDiscoveryContainer from './APIDiscoveryContainer';

const routes = [
  { path: '/', element: <Navigate to="/proxies" replace /> },
  { path: '/home', element: <HomePage /> },
  { path: '/connections', element: <ConnectionsPage /> },
  { path: '/configs', element: <ConfigPage /> },
  { path: '/logs', element: <LogsPage /> },
  { path: '/proxies', element: <ProxiesPage /> },
  { path: '/rules', element: <RulesPage /> },
  import.meta.env.DEV ? { path: '/style', element: <StyleGuidePage /> } : false,
].filter(Boolean) as RouteObject[];

function DashboardRouter() {
  const page = useRoutes(routes);
  const { pathname } = useLocation();
  return (
    <>
      <APIDiscoveryContainer />
      <SideBar />
      {/* 页面数据在等后端时只挂起内容区，侧边栏要留着能点，才能切到别的后端。
          key 跟着路径走：换页时重新挂载，淡入动画重播，滚动位置也回到顶部。
          scrollbar-gutter: stable 始终给竖向滚动条留位，避免网格列数抖动。
          只动 opacity：加 transform 会让页内 position: fixed 的元素改以这一层为参照 */}
      <div
        key={pathname}
        className="min-w-0 grow overflow-auto opacity-100 transition-opacity duration-200 ease-out [scrollbar-gutter:stable] starting:opacity-0 motion-reduce:transition-none max-[768px]:pt-[calc(64px+env(safe-area-inset-top))] max-[768px]:pb-0"
      >
        <Suspense fallback={<Loading />}>{page}</Suspense>
      </div>
    </>
  );
}

export function AppRouter() {
  return (
    <div className="fixed inset-0 flex bg-background text-foreground max-[768px]:flex-col">
      <Head />
      <Suspense fallback={<Loading />}>
        <HashRouter>
          <Routes>
            <Route path="/backend" element={<BackendPage />} />
            <Route path="*" element={<DashboardRouter />} />
          </Routes>
        </HashRouter>
      </Suspense>
    </div>
  );
}
