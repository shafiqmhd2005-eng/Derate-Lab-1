import React, { useState } from 'react';
import { FolderOpen, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Project } from '../types/derating';
import { DerateLabLogo } from './DerateLabLogo';

interface HomePageProps {
  projects: Project[];
  onCreateProject: (name: string) => void;
  onCreateSampleProject: () => void;
  onOpenProject: (projectId: string) => void;
  onRenameProject: (projectId: string, newName: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  projects,
  onCreateProject,
  onCreateSampleProject,
  onOpenProject,
  onRenameProject,
  onDeleteProject,
}) => {
  const [showNewModal, setShowNewModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newNameError, setNewNameError] = useState('');

  const [renamingProject, setRenamingProject] = useState<Project | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');

  const [deletingProject, setDeletingProject] = useState<Project | null>(null);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) {
      setNewNameError('Please enter a project name.');
      return;
    }
    onCreateProject(trimmed);
    setNewProjectName('');
    setNewNameError('');
    setShowNewModal(false);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingProject) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError('Project name cannot be empty.');
      return;
    }
    onRenameProject(renamingProject.id, trimmed);
    setRenamingProject(null);
    setRenameValue('');
    setRenameError('');
  };

  return (
    <div className="app-container">
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '28px',
          paddingBottom: '20px',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <DerateLabLogo />
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCreateSampleProject}
          >
            <Sparkles size={16} />
            Load Sample Project
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setNewProjectName('');
              setNewNameError('');
              setShowNewModal(true);
            }}
          >
            <Plus size={16} />
            New Project
          </button>
        </div>
      </header>

      <section style={{ marginBottom: '24px' }}>
        <div className="alert alert-info">
          <strong>Engineering Note:</strong> Always enter manufacturer datasheet ratings and
          project-specific derating guidelines. Any illustrative default thresholds or sample
          values are provided for reference only and are not verified engineering limits.
        </div>
      </section>

      {projects.length === 0 ? (
        <div
          className="card"
          style={{
            textAlign: 'center',
            padding: '48px 24px',
            maxWidth: '560px',
            margin: '32px auto',
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: '1.2rem' }}>No projects yet</h2>
          <p style={{ margin: '0 0 20px', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            Create a new derating analysis project or load an illustrative sample project to
            explore electrical, thermal, power electronics, and reliability checks.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowNewModal(true)}
            >
              <Plus size={16} />
              New Project
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCreateSampleProject}
            >
              <Sparkles size={16} />
              Load Sample Project
            </button>
          </div>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <article key={project.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
              <div>
                <h2 style={{ margin: '0 0 6px', fontSize: '1.08rem', fontWeight: 600 }}>
                  {project.name}
                </h2>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                  {project.components.length}{' '}
                  {project.components.length === 1 ? 'Component' : 'Components'}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOpenProject(project.id)}
                >
                  <FolderOpen size={15} />
                  Open Project
                </button>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label={`Rename ${project.name}`}
                    onClick={() => {
                      setRenamingProject(project);
                      setRenameValue(project.name);
                      setRenameError('');
                    }}
                  >
                    <Pencil size={14} />
                    Rename
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: '#dc2626' }}
                    aria-label={`Delete ${project.name}`}
                    onClick={() => setDeletingProject(project)}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* New Project Modal */}
      {showNewModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create New Project">
          <div className="modal-panel" style={{ maxWidth: '440px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Create New Project</h2>
            <form onSubmit={handleCreateSubmit}>
              <div className="field" style={{ marginBottom: '16px' }}>
                <label htmlFor="new-project-name">Project Name</label>
                <input
                  id="new-project-name"
                  className={`input ${newNameError ? 'input-error' : ''}`}
                  value={newProjectName}
                  onChange={(e) => {
                    setNewProjectName(e.target.value);
                    setNewNameError('');
                  }}
                  placeholder="e.g., Inverter Project"
                  autoFocus
                />
                {newNameError && <span className="error-text">{newNameError}</span>}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowNewModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Project Modal */}
      {renamingProject && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Rename Project">
          <div className="modal-panel" style={{ maxWidth: '440px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Rename Project</h2>
            <form onSubmit={handleRenameSubmit}>
              <div className="field" style={{ marginBottom: '16px' }}>
                <label htmlFor="rename-project-input">Project Name</label>
                <input
                  id="rename-project-input"
                  className={`input ${renameError ? 'input-error' : ''}`}
                  value={renameValue}
                  onChange={(e) => {
                    setRenameValue(e.target.value);
                    setRenameError('');
                  }}
                  autoFocus
                />
                {renameError && <span className="error-text">{renameError}</span>}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRenamingProject(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProject && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Delete Project Confirmation">
          <div className="modal-panel" style={{ maxWidth: '440px' }}>
            <h2 style={{ margin: '0 0 10px', fontSize: '1.15rem', color: '#991b1b' }}>
              Delete Project?
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently delete{' '}
              <strong>{deletingProject.name}</strong>? This will remove all{' '}
              {deletingProject.components.length} component(s) and their derating data.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingProject(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onDeleteProject(deletingProject.id);
                  setDeletingProject(null);
                }}
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
