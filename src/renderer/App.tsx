import AppShell from '../components/AppShell';
import StartScreen from '../components/StartScreen';
import { useProjectStore } from '../store/projectStore';

export default function App() {
  const hasOpenProject = useProjectStore((s) => s.hasOpenProject);
  return hasOpenProject ? <AppShell /> : <StartScreen />;
}
