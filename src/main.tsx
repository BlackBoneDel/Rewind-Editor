import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Home from './Home';
import { validProjectId } from './lib/storage';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import './design.css';
import './mobile.css';

const id=new URLSearchParams(window.location.search).get('project');
createRoot(document.getElementById('root')!).render(<React.StrictMode>{id && validProjectId(id)?<App projectId={id}/>:<Home invalidLink={id!==null}/>}</React.StrictMode>);
