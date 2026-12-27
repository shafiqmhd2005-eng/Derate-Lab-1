import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Cpu,
  FileBarChart,
  LayoutDashboard,
  Sliders,
} from 'lucide-react';
import { ComponentsSection } from './components/ComponentsSection';
import { DerateLabLogo } from './components/DerateLabLogo';
import { HomePage } from './components/HomePage';
import { OperatingStressSection } from './components/OperatingStressSection';
import { OverviewSection, WorkspaceTab } from './components/OverviewSection';
import { ParametersSection } from './components/ParametersSection';
import { PartAssistantBot } from './components/PartAssistantBot';
import { ReportsSection } from './components/ReportsSection';
import {
  createEmptyProject,
  createSampleProject,
  loadProjects,
  saveProjects,
} from './storage/projectStorage';
import { ComponentItem, Project } from './types/derating';

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const updateActiveProject = (updater: (project: Project) => Project) => {
    if (!activeProjectId) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProjectId
          ? { ...updater(p), updatedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const handleCreateProject = (name: string) => {
    const proj = createEmptyProject(name);
    setProjects((prev) => [proj, ...prev]);
    setActiveProjectId(proj.id);
    setActiveTab('overview');
    setSelectedComponentId(null);
  };

  const handleCreateSampleProject = () => {
    const sample = createSampleProject();
    setProjects((prev) => [sample, ...prev]);
    setActiveProjectId(sample.id);
    setActiveTab('overview');
    setSelectedComponentId(sample.components[0]?.id ?? null);
  };

  const handleOpenProject = (projectId: string) => {
    const proj = projects.find((p) => p.id === projectId);
    setActiveProjectId(projectId);
    setActiveTab('overview');
    setSelectedComponentId(proj?.components[0]?.id ?? null);
  };

  const handleRenameProject = (projectId: string, newName: string) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? { ...p, name: newName, updatedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
  };

  const handleAddComponents = (items: ComponentItem[]) => {
    updateActiveProject((proj) => ({
      ...proj,
      components: [...proj.components, ...items],
    }));
    if (items[0]) {
      setSelectedComponentId(items[0].id);
    }
  };

  const handleUpdateComponent = (updated: ComponentItem) => {
    updateActiveProject((proj) => ({
      ...proj,
      components: proj.components.map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const handleDeleteComponent = (compId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      components: proj.components.filter((c) => c.id !== compId),
    }));
    if (selectedComponentId === compId) {
      setSelectedComponentId(null);
    }
  };

  if (!activeProject) {
    return (
      <>
        <HomePage
          projects={projects}
          onCreateProject={handleCreateProject}
          onCreateSampleProject={handleCreateSampleProject}
          onOpenProject={handleOpenProject}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
        />
        <PartAssistantBot
          hasActiveProject={false}
          existingRefs={[]}
          onAddComponentToProject={() => {}}
        />
      </>
    );
  }

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Project Overview', icon: <LayoutDashboard size={16} /> },
    { id: 'components', label: 'Components', icon: <Cpu size={16} /> },
    { id: 'parameters', label: 'Parameters', icon: <Sliders size={16} /> },
    { id: 'stress', label: 'Operating Stress', icon: <Activity size={16} /> },
    { id: 'reports', label: 'Reports', icon: <FileBarChart size={16} /> },
  ];

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <DerateLabLogo compact />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveProjectId(null)}
            >
              <ArrowLeft size={15} /> Projects
            </button>
            <div
              style={{
                paddingLeft: '12px',
                borderLeft: '1px solid var(--border-strong)',
                fontWeight: 600,
                fontSize: '0.98rem',
                color: 'var(--text-primary)',
              }}
            >
              {activeProject.name}
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Project sections">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-tab ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="app-container">
        {activeTab === 'overview' && (
          <OverviewSection
            project={activeProject}
            onUpdateThresholds={(thresholds) =>
              updateActiveProject((proj) => ({ ...proj, thresholds }))
            }
            onImportComponents={handleAddComponents}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'components' && (
          <ComponentsSection
            project={activeProject}
            onAddComponents={handleAddComponents}
            onUpdateComponent={handleUpdateComponent}
            onDeleteComponent={handleDeleteComponent}
          />
        )}

        {activeTab === 'parameters' && (
          <ParametersSection
            project={activeProject}
            selectedComponentId={selectedComponentId}
            onSelectComponent={setSelectedComponentId}
            onUpdateComponent={handleUpdateComponent}
            onReplaceComponents={(components) =>
              updateActiveProject((proj) => ({ ...proj, components }))
            }
          />
        )}

        {activeTab === 'stress' && (
          <OperatingStressSection
            project={activeProject}
            selectedComponentId={selectedComponentId}
            onSelectComponent={setSelectedComponentId}
            onUpdateComponent={handleUpdateComponent}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsSection
            project={activeProject}
            onUpdateReportDetails={(reportDetails) =>
              updateActiveProject((proj) => ({ ...proj, reportDetails }))
            }
          />
        )}
      </main>

      <PartAssistantBot
        hasActiveProject={true}
        existingRefs={activeProject.components.map((c) => c.circuitRef)}
        onAddComponentToProject={(comp) => handleAddComponents([comp])}
      />
    </div>
  );
};

export default App;
