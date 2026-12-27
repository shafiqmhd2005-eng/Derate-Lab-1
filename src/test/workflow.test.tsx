import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

describe('DerateLab UI Workflow', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('supports creating a project, bulk adding components, configuring metrics, and expanding calculation', () => {
    render(<App />);

    // Create a new project
    fireEvent.click(screen.getAllByRole('button', { name: /New Project/i })[0]);
    const projInput = screen.getByLabelText(/Project Name/i);
    fireEvent.change(projInput, { target: { value: 'Inverter Project' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Project/i }));

    // Project workspace should display the project name
    expect(screen.getByText('Inverter Project')).toBeInTheDocument();

    // Navigate to Components and open Add Components two-step form
    fireEvent.click(screen.getByRole('button', { name: /^Components$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Components/i }));

    const qtyInput = screen.getByLabelText(/Number of Identical Components/i);
    fireEvent.change(qtyInput, { target: { value: '3' } });

    expect(screen.getByLabelText('Circuit reference 1')).toHaveValue('R101');
    expect(screen.getByLabelText('Circuit reference 2')).toHaveValue('R102');
    expect(screen.getByLabelText('Circuit reference 3')).toHaveValue('R103');

    fireEvent.click(screen.getByRole('button', { name: /Next: Component Details/i }));
    const commonStyle = screen.getByLabelText(/Common Part Style/i);
    fireEvent.change(commonStyle, {
      target: { value: 'RES 5.26K OHM 1% 1/8W 0805' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply to All/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add 3 Component/i }));

    // Verify components are in register
    expect(screen.getByDisplayValue('R101')).toBeInTheDocument();
    expect(screen.getByDisplayValue('R102')).toBeInTheDocument();
    expect(screen.getByDisplayValue('R103')).toBeInTheDocument();

    // Navigate to Parameters and add a Power metric to R101
    fireEvent.click(screen.getByRole('button', { name: /^Parameters$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Metric/i }));

    const maxRatingInput = screen.getByPlaceholderText(/Datasheet max rating/i);
    fireEvent.change(maxRatingInput, { target: { value: '0.125' } });

    // Navigate to Operating Stress and enter actual operating stress
    fireEvent.click(screen.getByRole('button', { name: /^Operating Stress$/i }));
    const actualInput = screen.getByLabelText(/^Actual Operating Stress \(/i);
    fireEvent.change(actualInput, { target: { value: '0.0625' } });

    // Calculation is hidden by default, then shown on click
    expect(screen.queryByText(/0\.0625 \/ 0\.125 × 100/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Show calculation/i }));
    expect(screen.getByText(/0\.0625 \/ 0\.125 × 100/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hide calculation/i })).toBeInTheDocument();

    // Verify localStorage persistence
    const saved = localStorage.getItem('deratelab_projects_v1');
    expect(saved).toBeTruthy();
    expect(saved).toContain('Inverter Project');
    expect(saved).toContain('R101');
  });
});
