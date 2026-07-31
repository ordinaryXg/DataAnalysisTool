import type { ActionCode, LayerVerdict } from '../../shared/types';

/** Spec §6.2 action matrix */
export function mapAction(efficiency: LayerVerdict, quality: LayerVerdict): ActionCode {
  if (efficiency === 'unknown') {
    return 'undetermined';
  }

  if (quality === 'unknown') {
    // pass → 观察；fail → 停投
    return efficiency === 'pass' ? 'watch' : 'pause';
  }

  if (efficiency === 'pass' && quality === 'pass') return 'scale_up';
  if (efficiency === 'pass' && quality === 'fail') return 'replace';
  if (efficiency === 'fail' && quality === 'pass') return 'watch';
  return 'pause'; // fail + fail
}
