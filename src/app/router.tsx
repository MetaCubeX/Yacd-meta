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

import Backend from '~/features/backend/Backend';
import Config from '~/features/config/Config';
import Connections from '~/features/connections/Connections';
import Home from '~/features/home/Home';
import Logs from '~/features/logs/Logs';
import Proxies from '~/features/proxies/Proxies';
import Rules from '~/features/rules/Rules';
import StyleGuide from '~/features/styleguide/StyleGuide';
import Loading from '~/ui/Loading';

import APIDiscoveryContainer from './APIDiscoveryContainer';
import { Head } from './Head';
import SideBar from './SideBar';

const routes = [
  { path: '/', element: <Navigate to="/proxies" replace /> },
  { path: '/home', element: <Home /> },
  { path: '/connections', element: <Connections /> },
  { path: '/configs', element: <Config /> },
  { path: '/logs', element: <Logs /> },
  { path: '/proxies', element: <Proxies /> },
  { path: '/rules', element: <Rules /> },
  import.meta.env.DEV ? { path: '/style', element: <StyleGuide /> } : false,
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
            <Route path="/backend" element={<Backend />} />
            <Route path="*" element={<DashboardRouter />} />
          </Routes>
        </HashRouter>
      </Suspense>
    </div>
  );
}
