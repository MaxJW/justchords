import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import Search from './pages/Search';
import Song from './pages/Song';
import Favorites from './pages/Favorites';
import Spotify from './pages/Spotify';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/ibm-plex-sans';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import './index.css';
import { applyTheme, currentTheme } from './lib/theme';

applyTheme(currentTheme()); // sync meta theme-color with the pre-paint boot script

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5 * 60 * 1000, retry: 1 },
  },
});

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Search /> },
      { path: 'song/:id', element: <Song /> },
      { path: 'favorites', element: <Favorites /> },
      { path: 'spotify', element: <Spotify /> },
      { path: 'callback', element: <Spotify /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
