import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Home from './Home';
import { validProjectId } from './lib/storage';
import './style.css';

const id=new URLSearchParams(window.location.search).get('project');
createRoot(document.getElementById('root')!).render(<React.StrictMode>{id && validProjectId(id)?<App projectId={id}/>:<Home invalidLink={id!==null}/>}</React.StrictMode>);
