import * as data from '@/data/categories';

import {
  addCategory,
  archiveCategory,
  categoryRemovalOptions,
  removeCategory,
  saveCategory,
} from '../actions';

jest.mock('@/data/categories', () => ({
  createCategory: jest.fn(),
  updateCategory: jest.fn(),
  setCategoryArchived: jest.fn(),
  deleteCategory: jest.fn(),
  isCategoryInUse: jest.fn(),
}));

const mocked = jest.mocked(data);
const input = { name: ' Pets ', kind: 'expense' as const, icon: 'paw', color: 'amber' };

beforeEach(() => jest.resetAllMocks());

describe('addCategory', () => {
  it('creates a category with an icon and colour (FR-030)', async () => {
    mocked.createCategory.mockResolvedValue();
    await expect(addCategory('u1', input)).resolves.toEqual({ ok: true });
    expect(mocked.createCategory).toHaveBeenCalledWith('u1', {
      name: 'Pets',
      kind: 'expense',
      icon: 'paw',
      color: 'amber',
    });
  });

  it('refuses a category without an icon from the built-in set', async () => {
    const result = await addCategory('u1', { ...input, icon: '' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.icon).toBe('Choose an icon');
    expect(mocked.createCategory).not.toHaveBeenCalled();
  });
});

describe('saveCategory', () => {
  it('sends only the name, icon and colour, never the kind', async () => {
    mocked.updateCategory.mockResolvedValue();
    await saveCategory('u1', 'c1', input);
    expect(mocked.updateCategory).toHaveBeenCalledWith('u1', 'c1', {
      name: 'Pets',
      icon: 'paw',
      color: 'amber',
    });
  });
});

describe('archiveCategory', () => {
  it('archives a category', async () => {
    mocked.setCategoryArchived.mockResolvedValue();
    await expect(archiveCategory('u1', 'c1', true)).resolves.toEqual({ ok: true });
    expect(mocked.setCategoryArchived).toHaveBeenCalledWith('u1', 'c1', true);
  });
});

describe('removeCategory (FR-031)', () => {
  it('deletes an unused category', async () => {
    mocked.isCategoryInUse.mockResolvedValue(false);
    mocked.deleteCategory.mockResolvedValue();
    await expect(removeCategory('u1', 'c1')).resolves.toEqual({ ok: true });
  });

  it('refuses to delete a category that transactions use', async () => {
    mocked.isCategoryInUse.mockResolvedValue(true);
    const result = await removeCategory('u1', 'c1');
    expect(result.ok).toBe(false);
    expect(mocked.deleteCategory).not.toHaveBeenCalled();
  });

  it('does not delete when the check fails', async () => {
    mocked.isCategoryInUse.mockRejectedValue(new Error('offline'));
    const result = await removeCategory('u1', 'c1');
    expect(result.ok).toBe(false);
    expect(mocked.deleteCategory).not.toHaveBeenCalled();
  });
});

describe('categoryRemovalOptions', () => {
  it('treats a failed check as in use', async () => {
    mocked.isCategoryInUse.mockRejectedValue(new Error('offline'));
    expect(await categoryRemovalOptions('u1', 'c1')).toEqual({
      canDelete: false,
      canArchive: true,
    });
  });
});
