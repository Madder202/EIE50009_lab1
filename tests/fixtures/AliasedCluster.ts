import { GuardedCluster } from './GuardedCluster.js';
export class AliasedCluster extends GuardedCluster {
    override clone(): GuardedCluster {
        return this;
    }
}
