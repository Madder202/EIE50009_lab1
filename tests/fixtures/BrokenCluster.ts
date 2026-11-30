import { GuardedCluster } from './GuardedCluster.js';
export class BrokenCluster extends GuardedCluster {
    override clone(): GuardedCluster {
        return super.clone();
    }
}
