import { makeMysteryCrate, makeVipTruck } from './models';
import { ActorView } from './render/actors';
import { BuyerView } from './render/buyers';
import { CropView } from './render/crops';
import { DutyView } from './render/duties';
import { GoalGhostView } from './render/goalGhost';
import { ForemanView } from './render/foreman';
import { GoldenCropView } from './render/goldenCrops';
import { JuiceEffects } from './render/juiceEffects';
import { OverlayView } from './render/overlays';
import { SceneRig } from './render/scene';
import type { RenderState } from './render/types';
import { VipTruckView } from './render/vipTruck';
import { WeatherFxView } from './render/weatherFx';
import { WorldView } from './render/world';

export type { RenderState } from './render/types';

export class GameRenderer {
  readonly canvas: HTMLCanvasElement;
  private sceneRig: SceneRig;
  private world: WorldView;
  private crops: CropView;
  private actors: ActorView;
  private buyers: BuyerView;
  private overlays: OverlayView;
  private duties: DutyView;
  private juice: JuiceEffects;
  private ghosts: GoalGhostView;
  private goldenCrops: GoldenCropView;
  private weatherFx: WeatherFxView;
  private vipTruck: VipTruckView;
  private foreman: ForemanView;
  private estateTheme = '';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.sceneRig = new SceneRig(canvas);
    this.world = new WorldView(this.sceneRig.scene);
    this.crops = new CropView(this.sceneRig.scene);
    this.actors = new ActorView(this.sceneRig.scene);
    this.buyers = new BuyerView();
    this.overlays = new OverlayView();
    this.duties = new DutyView();
    this.juice = new JuiceEffects(this.sceneRig.scene);
    this.ghosts = new GoalGhostView(this.sceneRig.scene);
    this.goldenCrops = new GoldenCropView(this.sceneRig.scene);
    this.weatherFx = new WeatherFxView(this.sceneRig.scene, makeMysteryCrate);
    this.vipTruck = new VipTruckView(makeVipTruck);
    this.foreman = new ForemanView();
    this.sceneRig.resize();
  }

  resize(): void {
    this.sceneRig.resize();
  }

  setCameraPreset(preset: 'follow' | 'field' | 'stall'): void {
    this.sceneRig.cameraPreset = preset;
  }

  render(state: RenderState): void {
    const t0 = performance.now();
    if (state.estateTheme !== this.estateTheme) {
      this.estateTheme = state.estateTheme;
      this.sceneRig.applyEstateTheme(state.estateTheme);
    }
    this.world.sync(state);
    this.actors.sync(state, this.sceneRig.scene);
    this.buyers.sync(state, this.sceneRig.scene);
    this.overlays.sync(state, this.sceneRig.scene);
    this.duties.sync(state, this.sceneRig.scene);
    this.sceneRig.updateCamera(state);
    this.world.updateLodLabels(state, this.sceneRig);
    this.actors.updateCharacters(state);
    this.buyers.update(state);
    this.crops.updateCrops(state, this.world, this.sceneRig.quality.cropStride);
    this.overlays.updatePads(state);
    this.actors.updateCash(state, this.world);
    this.actors.updateFlies(state);
    this.crops.updateParticles(state);
    this.actors.updateMachines(state, this.world);
    this.world.updateBuildings(state, this.sceneRig.quality.decor);
    this.overlays.updateFloaters(state, this.sceneRig);
    this.overlays.updateArrow(state, this.sceneRig);
    this.overlays.updateGoal(state);
    this.duties.update(state, this.sceneRig);
    this.juice.sync(state, this.actors.playerRigGroup());
    this.ghosts.update(state);
    this.goldenCrops.update(state);
    this.weatherFx.update(state, this.sceneRig, this.sceneRig.scene);
    this.vipTruck.sync(state, this.sceneRig.scene);
    this.foreman.sync(state, this.sceneRig.scene);
    this.juice.maybeSparkle(state);
    this.sceneRig.renderer.render(this.sceneRig.scene, this.sceneRig.camera);
    this.sceneRig.trackQuality(performance.now() - t0, state.time);
  }
}
