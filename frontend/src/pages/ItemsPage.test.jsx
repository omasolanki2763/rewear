import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import api from '../api';
import ItemsPage from './ItemsPage';

vi.mock('../api', () => ({
  default: {
    get: vi.fn(),
  },
}));

describe('ItemsPage form field attributes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({
      data: {
        success: true,
        data: [],
        pagination: { currentPage: 1, totalPages: 0, totalItems: 0, itemsPerPage: 9 },
      },
    });
  });

  it('gives every search and filter input/select a non-empty id and name', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={['/items']}>
        <ItemsPage />
      </MemoryRouter>
    );

    await screen.findByText(/The Community Garment Archive/i);
    const filterToggle = screen.getByRole('button', { name: /All filters/i });
    if (filterToggle.getAttribute('aria-expanded') !== 'true') {
      await user.click(filterToggle);
    }

    const controls = [...container.querySelectorAll('input, select, textarea')];
    expect(controls.length).toBeGreaterThan(5);
    for (const control of controls) {
      expect(control.id).toBeTruthy();
      expect(control.getAttribute('name')).toBeTruthy();
    }
  });
});
