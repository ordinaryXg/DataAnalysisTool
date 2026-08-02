import fs from 'fs/promises';
import path from 'path';
import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { AutoUnpackNativesPlugin } from '@electron-forge/plugin-auto-unpack-natives';
import { WebpackPlugin } from '@electron-forge/plugin-webpack';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

import { mainConfig } from './config/webpack.main.config';
import { rendererConfig } from './config/webpack.renderer.config';

/** Webpack 打包只复制 .webpack；external 的 better-sqlite3 需手动拷入安装包 */
async function copyBetterSqlite3IntoPackage(buildPath: string): Promise<void> {
  const src = path.resolve(__dirname, 'node_modules', 'better-sqlite3');
  const dest = path.join(buildPath, 'node_modules', 'better-sqlite3');
  await fs.mkdir(path.join(buildPath, 'node_modules'), { recursive: true });
  // 需保留 deps/src：packager 会对原生模块做 electron-rebuild
  await fs.cp(src, dest, { recursive: true });
}

/** 安装包/可执行文件固定英文名；界面显示名仍用 package.json 的 productName（中文） */
const EXE_NAME = 'CreativePlacementDiagnosis';

const config: ForgeConfig = {
  // 避免项目 out/ 被 IDE/索引占用导致 EBUSY，安装包输出到临时目录
  outDir: path.resolve('C:\\Temp\\DataAnalysisTool-release'),
  packagerConfig: {
    asar: true,
    // 避免中文 productName 生成 ?????????.exe（Squirrel 不支持）
    executableName: EXE_NAME,
    win32metadata: {
      FileDescription: '素材投放诊断',
      ProductName: '素材投放诊断',
      InternalName: EXE_NAME,
      OriginalFilename: `${EXE_NAME}.exe`,
    },
    // 原生 .node 必须解包，否则 Electron 无法加载
    asarUnpack: ['**/node_modules/better-sqlite3/**/*', '**/*.{node,dll}'],
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({
      name: EXE_NAME,
      exe: `${EXE_NAME}.exe`,
      setupExe: `${EXE_NAME}Setup.exe`,
    }),
    new MakerZIP({}, ['darwin']),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  hooks: {
    packageAfterCopy: async (_config, buildPath) => {
      await copyBetterSqlite3IntoPackage(buildPath);
    },
  },
  plugins: [
    new AutoUnpackNativesPlugin({}),
    new WebpackPlugin({
      mainConfig,
      renderer: {
        config: rendererConfig,
        entryPoints: [
          {
            html: './src/renderer/index.html',
            js: './src/renderer/index.tsx',
            name: 'main_window',
            preload: {
              js: './src/main/preload.ts',
            },
          },
        ],
      },
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
