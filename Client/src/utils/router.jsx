import { createContext, useContext, useEffect, useState, useCallback, Children } from 'react';

const RouterContext = createContext(null);
const ParamsContext = createContext({});

function matchPath(routePath, currentPath) {
  if (routePath === '*') return { matched: true, params: {} };
  if (routePath === currentPath) return { matched: true, params: {} };

  const routeParts = routePath.split('/').filter(Boolean);
  const pathParts = currentPath.split('/').filter(Boolean);
  if (routeParts.length !== pathParts.length) return { matched: false, params: {} };

  const params = {};
  for (let i = 0; i < routeParts.length; i += 1) {
    if (routeParts[i].startsWith(':')) {
      params[routeParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
    } else if (routeParts[i] !== pathParts[i]) {
      return { matched: false, params: {} };
    }
  }
  return { matched: true, params };
}

export function BrowserRouter({ children }) {
  const [pathname, setPathname] = useState(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to, options = {}) => {
    if (to === window.location.pathname) return;
    if (options.replace) {
      window.history.replaceState({}, '', to);
    } else {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
  }, []);

  return (
    <RouterContext.Provider value={{ pathname, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useNavigate() {
  return useContext(RouterContext).navigate;
}

export function useLocation() {
  return { pathname: useContext(RouterContext).pathname };
}

export function useParams() {
  return useContext(ParamsContext);
}

export function Link({ to, children, className, ...props }) {
  const navigate = useNavigate();
  const handleClick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={handleClick} className={className} {...props}>
      {children}
    </a>
  );
}

export function Navigate({ to, replace = false }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace });
  }, [to, replace, navigate]);
  return null;
}

export function Route({ element }) {
  return element;
}

export function Routes({ children }) {
  const { pathname } = useLocation();
  const routes = Children.toArray(children);

  for (const child of routes) {
    if (!child || !child.props) continue;
    const { path, element } = child.props;
    const { matched, params } = matchPath(path, pathname);
    if (matched) {
      return <ParamsContext.Provider value={params}>{element}</ParamsContext.Provider>;
    }
  }
  return null;
}
