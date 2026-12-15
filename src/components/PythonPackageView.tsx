import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree, Terminal } from 'lucide-react';
import projectFiles from '../data/pythonProjectFiles.json';

interface ProjectFile {
  path: string;
  content: string;
}

const files = projectFiles as ProjectFile[];

const syllabusRows = [
  {
    concept: '3D Object Creation & Primitives',
    details: 'VPython sphere, box, cylinder, arrow, curve, and label primitives across all three simulations.',
  },
  {
    concept: 'Translation & Object Positioning',
    details: 'Real-time world-space coordinate updates for the pendulum bob, projectile sphere, and bouncing ball.',
  },
  {
    concept: 'Rotation',
    details: 'Dynamic launch barrel orientation via trigonometric axis vectors and pendulum rotation about a fixed pivot.',
  },
  {
    concept: 'Scaling',
    details: 'Dynamic suspension rod axis scaling in Pendulum Motion and impact squash-and-stretch size deformation in Bouncing Ball.',
  },
  {
    concept: 'Animation & Timing',
    details: 'Paced rate(60) loop using bounded wall-clock dt multiplied by user-selectable simulation speeds (0.25x–2.0x).',
  },
  {
    concept: 'Lighting & Shading',
    details: 'Three-point distant_light rig (warm key, cool fill, rear rim), ambient illumination, and specular shininess.',
  },
  {
    concept: '3D Visualization & Camera',
    details: 'Color-coded coordinate axes, ground reference grids, meter gauge ticks, motion trails, orbit/zoom, and preset views.',
  },
  {
    concept: 'HCI Usability & Error Prevention',
    details: 'Consistent Play/Pause/Reset layout, immediate visual feedback, readable contrast, and range-checked numeric validation.',
  },
];

export function PythonPackageView() {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '3D_Physics_Laboratory/main.py');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleCopyFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

  const setupCommands = `python -m venv venv\n.\\venv\\Scripts\\Activate.ps1\npip install -r requirements.txt\npython -m unittest discover -s tests -v\npython main.py`;

  const handleCopyCmds = async () => {
    try {
      await navigator.clipboard.writeText(setupCommands);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-8">
      {/* Header & Download Strip */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Python &amp; VPython Source Package
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Complete university submission folder structured for Python and VPython in VS Code on Windows,
            including unit tests, installation commands, and course syllabus documentation.
          </p>
        </div>
        <a
          href="/3D_Physics_Laboratory.zip"
          download="3D_Physics_Laboratory.zip"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Download 3D_Physics_Laboratory.zip
        </a>
      </div>

      {/* Windows + VS Code Quickstart & Syllabus Mapping */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-base">
              <Terminal className="w-4 h-4 text-sky-700" />
              <h2>Windows &amp; VS Code Execution</h2>
            </div>
            <button
              type="button"
              onClick={handleCopyCmds}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCmd ? 'Copied' : 'Copy Commands'}
            </button>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Extract the ZIP archive, open <code className="text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">3D_Physics_Laboratory</code> in VS Code, and run these commands in the terminal:
          </p>
          <pre className="bg-slate-900 text-slate-100 text-xs font-mono p-4 rounded-lg overflow-x-auto leading-relaxed">
            {setupCommands}
          </pre>
          <p className="text-xs text-slate-600 leading-relaxed">
            When <code className="text-slate-900 bg-slate-100 px-1 py-0.5 rounded">python main.py</code> runs, VPython opens a local WebGL browser tab automatically. No internet connection or database is required after installing VPython.
          </p>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            HCI &amp; Computer Graphics Syllabus Mapping
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-4">Course Topic</th>
                  <th className="py-2">Implementation in 3D Physics Laboratory</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {syllabusRows.map((row) => (
                  <tr key={row.concept}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900 align-top whitespace-nowrap">
                      {row.concept}
                    </td>
                    <td className="py-2.5 text-slate-600 leading-snug">
                      {row.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Interactive Source Code Browser */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FolderTree className="w-4 h-4 text-sky-700" />
            <span>Project Source Explorer</span>
            <span className="text-slate-400 font-normal">·</span>
            <span className="text-xs font-normal text-slate-600">{files.length} files</span>
          </div>
          {activeFile && (
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-600 truncate max-w-[320px]">
                {activeFile.path}
              </span>
              <button
                type="button"
                onClick={handleCopyFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {copiedPath === activeFile.path ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedPath === activeFile.path ? 'Copied' : 'Copy File'}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/50 p-3 space-y-1">
            {files.map((f) => {
              const shortName = f.path.replace('3D_Physics_Laboratory/', '');
              const isSelected = activeFile?.path === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-mono rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-sky-700 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{shortName}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-9 bg-slate-950 text-slate-100 p-4 overflow-auto max-h-[540px]">
            <pre className="text-xs font-mono leading-relaxed whitespace-pre">
              {activeFile?.content}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
