import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('Không tìm thấy app root.');
if (/^\/dev\/dual-cube\/?$/.test(location.pathname)) {
  void import('./features/cube/DualCube.svelte').then(({ default: DualCube }) =>
    mount(DualCube, { target }),
  );
} else mount(App, { target });
