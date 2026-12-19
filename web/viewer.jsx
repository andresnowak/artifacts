import React from 'react';
import { createRoot } from 'react-dom/client';
import { Workspace } from './Workspace.jsx';
import View from '#view';
import './style.css';

const { id, kind, value } = JSON.parse(document.getElementById('data').textContent);
document.title = id;
createRoot(document.getElementById('root')).render(
  <Workspace id={id}>
    <div className="editor">
      {kind === 'document'
        ? <div className="note"><article><View text={value} /></article></div>
        : <View initialValue={value} />}
    </div>
  </Workspace>
);
