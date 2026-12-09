// Bilingual catalog data with accessible plain-Chinese titles & explanations for non-specialist reviewers

window.RAINBOW_CATALOG = {
  GROUPS: {
    physics: ["彩虹的形成与外观", "Rainbow physics"],
    methods: ["计算方法与加速", "Numerical methods and verification"],
    inverse: ["从彩虹反推水滴大小", "Parameter inference"],
  },

  KIND_LABELS: {
    sphere: ["单颗水滴光线追踪", "Single-drop ray tracing"],
    spectrum: ["水色散与多色彩虹", "Single-drop dispersion"],
    wave: ["单色波动与附属条纹", "Airy and Debye comparison"],
    "radius-scan": ["模拟观测与反推水滴半径", "Single-drop scan and radius fit"],
    mixture: ["雨虹与雾虹对比", "Broadband rainbow and fogbow"],
  },

  STORY: [
    {
      id: "story:sphere",
      resultKey: "sphere",
      title: ["主虹和副虹从哪里来", "Where do the primary and secondary bows come from?"],
      finding: [
        "追踪光线在水滴内反射 1 次和 2 次的路径，直观看到主虹（约 42°）和副虹（约 51°）是怎么形成的。图中虹角 ρ 从背对太阳的方向量起。",
        "Trace one and two internal reflections to the bright arcs. The rainbow angle ρ starts at the anti-incident axis and the scattering angle θ at the incident propagation direction. Their sum is 180°."
      ],
      figureZh: "assets/figures/zh/primary.png",
      figure: "assets/figures/primary-rainbow.png",
      extraFiguresZh: ["assets/figures/zh/secondary.png"],
      extraFigures: ["assets/figures/secondary-rainbow.png"],
      liveKind: "sphere",
      command: "python -m rainbowmc.research_workspace run sphere"
    },
    {
      id: "story:wave",
      resultKey: "wave",
      title: ["水滴大小怎么影响彩虹条纹", "How does radius change wave fringes?"],
      finding: [
        "当水滴较小时，光的波动干涉会在主虹内侧形成一圈圈明暗相间的附属条纹。水滴越小，主峰越偏内侧、条纹间距越宽。",
        "Monochromatic wave calculations show fringes near the primary peak. Examine peak location and fringe spacing as radius changes."
      ],
      figureZh: "assets/figures/zh/wave.png",
      figure: "assets/figures/monochromatic-wave-validation.png",
      liveKind: "wave",
      command: "python -m rainbowmc.research_workspace run wave"
    },
    {
      id: "story:mixture",
      resultKey: "mixture",
      title: ["为什么雨虹鲜艳、雾虹偏白", "How do size distributions shape rainbows and fogbows?"],
      finding: [
        "自然界的水滴大小各不相同。大雨滴形成的雨虹颜色清晰分明；而微小的雾滴会让各种颜色严重展宽并叠加在一起，看起来就偏白、边缘模糊。",
        "The broadband example integrates over radius and wavelength. Compare spectral widths and fringe contrast alongside the colors under shared exposure."
      ],
      figureZh: "assets/figures/zh/mixture.png",
      figure: "assets/figures/rainbow-fogbow.png",
      extraFiguresZh: ["assets/figures/zh/mixture-color.png"],
      extraFigures: ["assets/figures/colors.png"],
      liveKind: "mixture",
      command: "python -m rainbowmc.research_workspace run mixture"
    },
    {
      id: "story:radius-scan",
      resultKey: "radius-scan",
      title: ["怎么通过彩虹反推水滴有多大", "How can an angular scan reveal radius?"],
      finding: [
        "模拟真实相机拍到的带镜头模糊和随机噪声的彩虹亮度曲线，通过曲线拟合反推出水滴的真实半径，并检验不同光学模型的准确度。",
        "A virtual detector adds finite angular response and noise to a single-drop scan. Compare the fit to synthetic truth, then explore full Mie and Debye model mismatch."
      ],
      figureZh: "assets/figures/zh/inverse.png",
      figure: "assets/figures/radius-inversion.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.research_workspace run radius-scan"
    }
  ],

  CHECKS: [
    {
      id: "check:sphere",
      resultKey: "sphere",
      title: ["模拟结果与理论公式对照", "Angular spectra, closure and independent theory"],
      finding: [
        "将程序模拟出的 1 到 13 阶彩虹位置、亮度和偏振能量占比，与经典物理理论公式逐项核对，验证程序计算准确可靠。",
        "Check angles, order-specific power and S/P closure over representative cases for orders 1–13, and convergence across bin and sample sizes."
      ],
      figureZh: "assets/figures/zh/secondary.png",
      figure: "assets/figures/secondary-rainbow.png",
      liveKind: "sphere",
      command: "python -m rainbowmc.research_workspace run validation"
    },
    {
      id: "check:sampling",
      resultKey: "sampling",
      title: ["光线数量越多误差有多小", "Sampling convergence and aperture"],
      finding: [
        "对比不同随机和均匀采样方法，随着追踪光线数量增加，副虹亮度和局部区域能量的计算误差都能稳定下降。",
        "Check the secondary spectrum and off-axis aperture power separately against independent references, with repeated estimates retained."
      ],
      figureZh: "assets/figures/zh/sampling.png",
      figure: "assets/figures/sampling-convergence.png",
      liveKind: "sphere",
      command: "python -m rainbowmc.research_workspace run sampling"
    },
    {
      id: "check:hpc",
      resultKey: "hpc",
      title: ["CPU 与显卡加速速度对比", "Performance under a common error budget"],
      finding: [
        "在保证同等计算精度的前提下，对比普通单核程序、多线程 CPU 和显卡加速（CUDA）的完整运行耗时。",
        "Check the physics error budget at each workload and distinguish steady-state, end-to-end and device transfer timing."
      ],
      figureZh: "assets/figures/zh/paper-benchmark.png",
      figure: "assets/figures/paper-benchmarks.png",
      liveKind: null,
      command: "python -m rainbowmc.research_workspace run hpc"
    },
    {
      id: "check:convergence",
      resultKey: "convergence",
      title: ["加密计算网格后的结果稳定性", "Broadband integration convergence"],
      finding: [
        "把水滴大小和角度划分加密之后再次计算，确认宽带彩虹的亮度曲线变化极小（远低于 1% 误差上限），说明计算已经稳定。",
        "Compare radius quadrature refinement and independent integration for 0.125° bins."
      ],
      figureZh: "assets/figures/zh/convergence.png",
      figure: "assets/figures/rainbow-fogbow.png",
      liveKind: "mixture",
      command: "python -m rainbowmc.research_workspace run mixture"
    },
    {
      id: "check:matrix",
      resultKey: "matrix",
      title: ["不同拍摄条件下的测径稳定性", "Inversion sensitivity to setup and search grid"],
      finding: [
        "在 378 组不同水滴半径、镜头清晰度和噪声强度的测试中，核查反推水滴大小的稳定程度，明确结论适用的条件范围。",
        "In the expanded matrix, 23 of 378 comparisons change interval classification with the radius search grid. Interpret each SNR result within its synthetic setup."
      ],
      figureZh: "assets/figures/zh/matrix.png",
      figure: "assets/figures/coverage.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.experiments.linewidth_matrix"
    },
    {
      id: "check:coverage",
      resultKey: "inverse",
      title: ["半径误差区间的可靠度检验", "Calibration error and interval coverage"],
      finding: [
        "重复多次带噪声的模拟测量，检验程序给出的 95% 置信区间是否真的能以约 95% 的概率包住水滴的真实半径。",
        "Inspect empirical interval coverage and systematic bias under calibration offsets."
      ],
      figureZh: "assets/figures/zh/coverage.png",
      figure: "assets/figures/coverage.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.research_workspace run inverse"
    }
  ],

  RESULTS: [
    {
      key: "sphere", group: "physics",
      title: ["单颗水滴的光线路径与验算", "Spherical ray paths and independent integration"],
      finding: [
        "展示光线进出球形水滴形成主虹和副虹的路径，并用解析积分公式逐阶核对彩虹的角度位置与能量占比。",
        "Follow rays through the drop to explain the primary and secondary bows. Independent integration checks order-resolved spectra, S/P power and truncation."
      ],
      figureZh: "assets/figures/zh/primary.png",
      figure: "assets/figures/primary-rainbow.png",
      extraFiguresZh: ["assets/figures/zh/secondary.png", "assets/figures/zh/single-drop.png"],
      extraFigures: ["assets/figures/secondary-rainbow.png", "assets/figures/workspace-single-drop.png"],
      liveKind: "sphere",
      command: "python -m rainbowmc.research_workspace run sphere"
    },
    {
      key: "solar", group: "physics",
      title: ["水对不同色光的折射与太阳光对比", "Water dispersion and the reference solar spectrum"],
      finding: [
        "不同颜色的光在水中偏折角度不同，从而分离出七彩色带。这里对比理想均匀白光与真实标准太阳光照射下的彩虹亮度和显色效果。",
        "Apply a flat spectrum and the ASTM G173 reference spectrum to the same spherical-drop response. The archive includes physical power and display color."
      ],
      figureZh: "assets/figures/zh/solar.png",
      figure: "assets/figures/solar-spectrum-comparison.png",
      liveKind: "spectrum",
      command: "python -m rainbowmc.research_workspace run solar"
    },
    {
      key: "scene", group: "physics",
      title: ["不同位置观察者看到的彩虹", "Two observers and a finite droplet field"],
      finding: [
        "在有限范围的一片雨幕中移动观察者的位置，对比两位观察者各自能看到的彩虹弧段形状和每个像素接收到的光强。",
        "Move the observer in a single-scattering simulation of a dilute droplet field, then compare the visible arcs and power received per pixel."
      ],
      figureZh: "assets/figures/zh/scene-color.png",
      figure: "assets/figures/two-observer-rainbows.png",
      extraFiguresZh: ["assets/figures/zh/scene-power.png"],
      extraFigures: ["assets/figures/power.png"],
      liveKind: null,
      command: "python -m rainbowmc.research_workspace run scene"
    },
    {
      key: "wave", group: "physics",
      title: ["单色光下的波动条纹对比", "Monochromatic primary-rainbow wave models"],
      finding: [
        "对比几何光学与两种经典波动模型（Airy 与 Debye）在同一口径下的结果，直观查看主虹峰值偏移和内侧附属条纹随水滴大小的变化。",
        "Put the Airy and Debye primary-bow models on a common angular and normalization convention to compare peaks, fringes and radius dependence."
      ],
      figureZh: "assets/figures/zh/wave.png",
      figure: "assets/figures/monochromatic-wave-validation.png",
      liveKind: "wave",
      command: "python -m rainbowmc.research_workspace run wave"
    },
    {
      key: "mixture", group: "physics",
      title: ["雨虹与雾虹的亮度与色彩对比", "Broadband rainbows, fogbows and spheroid geometry"],
      finding: [
        "综合考虑水滴大小分布和全波段可见光，直接对比雨虹与雾虹的亮度曲线、条纹清晰度以及同一曝光下的真实视觉颜色。",
        "Compare broadband spectra and color under shared exposure for different radius distributions, and inspect a separate spheroid boundary check."
      ],
      figureZh: "assets/figures/zh/mixture.png",
      figure: "assets/figures/rainbow-fogbow.png",
      extraFiguresZh: ["assets/figures/zh/mixture-color.png"],
      extraFigures: ["assets/figures/colors.png"],
      liveKind: "mixture",
      command: "python -m rainbowmc.research_workspace run mixture"
    },
    {
      key: "spheroid-shape", group: "physics",
      title: ["圆水滴与压扁水滴的光路对比", "Spherical and spheroidal ray paths"],
      finding: [
        "下落中的较大雨滴会被空气阻力略微压扁。用完全相同的入射光线，对比正球形水滴和扁球形水滴内部光路与出射角度的区别。",
        "Use common incident coordinates to compare representative paths and order-resolved far fields for spheres and spheroids."
      ],
      figureZh: "assets/figures/spheroid-ray-paths-zh.png",
      figure: "assets/figures/spheroid-ray-paths.png",
      liveKind: "sphere",
      command: "python -m rainbowmc.research_workspace run spheroid-shape"
    },
    {
      key: "sampling", group: "methods",
      title: ["不同光线采样方式的精度对比", "Disk sampling and Fresnel power splitting"],
      finding: [
        "以精确解析积分为标准答案，对比随机采样、分层采样和准随机采样在副虹角谱及局部接收功率上的误差下降速度。",
        "Use independent integration to compare secondary-bow errors and primary-bow aperture power as the sample count changes."
      ],
      figureZh: "assets/figures/zh/sampling.png",
      figure: "assets/figures/sampling-convergence.png",
      liveKind: "sphere",
      command: "python -m rainbowmc.research_workspace run sampling"
    },
    {
      key: "hpc", group: "methods",
      title: ["CPU 与显卡加速耗时对比", "CPU and CUDA ray tracing"],
      finding: [
        "在相同光线规模和精度要求下，实测普通 Python、NumPy、多线程加速与显卡加速（CUDA）从启动到出结果的完整耗时。",
        "Compare end-to-end timings for the same workloads and error budget. The archive records the original hardware, compilation, transfers and aggregation."
      ],
      figureZh: "assets/figures/zh/hpc.png",
      figure: "assets/figures/cpu-cuda-benchmark.png",
      extraFiguresZh: ["assets/figures/zh/paper-benchmark.png"],
      extraFigures: ["assets/figures/paper-benchmarks.png"],
      liveKind: null,
      command: "python -m rainbowmc.research_workspace run hpc"
    },
    {
      key: "surrogate", group: "methods",
      title: ["直接计算、查表与神经网络加速对比", "Direct integration, lookup and MLP surrogate"],
      finding: [
        "对比直接数值计算、预存查表插值和小型神经网络代理模型在预测彩虹角谱时的耗时与误差，在速度提升约百倍的同时保持极低误差。",
        "Compare angular-spectrum error and query time at held-out refractive indices. The conclusions cover the tested indices and rainbow orders."
      ],
      figureZh: "assets/figures/zh/surrogate.png",
      figure: "assets/figures/radial-surrogate-benchmark.png",
      liveKind: null,
      command: "python -m rainbowmc.research_workspace run surrogate"
    },
    {
      key: "convergence", group: "methods",
      title: ["细角度网格下的计算稳定性检验", "Radius integration convergence for fine broadband spectra"],
      finding: [
        "将角度分辨率细化到 0.125° 后，对照不同密度的水滴尺寸积分结果，确认宽带彩虹角谱的误差稳定控制在预设阈值以内。",
        "Check convergence of broadband spherical-drop averaging in 0.125° bins against an independent quadrature."
      ],
      figureZh: "assets/figures/zh/convergence.png",
      figure: "assets/figures/rainbow-fogbow.png",
      liveKind: "mixture",
      command: "python -m rainbowmc.research_workspace run mixture"
    },
    {
      key: "workspace", group: "methods",
      title: ["系统流程与结果导出", "Workspace and evidence export"],
      finding: [
        "直观展示整套软件的工作流程：从输入水滴与光线参数，经光线追踪或波动计算，到自动保存数据图表并支持页面查看与导出。",
        "Review workspace checks, reproducibility evidence and archived files."
      ],
      figureZh: "assets/figures/zh/architecture.png",
      figure: "assets/figures/paper-architecture.png",
      liveKind: null,
      command: "python -m rainbowmc.research_workspace gui"
    },
    {
      key: "inverse", group: "inverse",
      title: ["理想条件下的水滴半径反推测试", "Single-parameter Debye inversion baseline"],
      finding: [
        "在已知真实水滴大小的模拟实验中，检查反推拟合的误差曲线、估计准确度，以及多次重复试验的置信区间命中率。",
        "Inspect radius residual profiles, errors and interval coverage against known synthetic truth."
      ],
      figureZh: "assets/figures/zh/inverse.png",
      figure: "assets/figures/radius-inversion.png",
      extraFiguresZh: ["assets/figures/zh/coverage.png"],
      extraFigures: ["assets/figures/coverage.png"],
      liveKind: "radius-scan",
      command: "python -m rainbowmc.research_workspace run inverse"
    },
    {
      key: "radius-scan", group: "inverse",
      title: ["模拟相机拍摄与半径拟合演示", "Single-drop synthetic scan and fit"],
      finding: [
        "先模拟相机拍下一颗水滴的彩虹角度扫描信号（包含镜头模糊和随机噪声），再把这份模拟观测读回程序，自动拟合反推出水滴半径。",
        "Simulate a scan with a specified angular response and noise, then read it back and fit the radius."
      ],
      figureZh: "assets/figures/zh/inverse.png",
      figure: "assets/figures/radius-inversion.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.research_workspace run radius-scan"
    },
    {
      key: "joint", group: "inverse",
      title: ["同时反推水滴大小和光波长的难度", "Joint Debye radius and wavelength inversion"],
      finding: [
        "如果不考虑水对不同颜色光的折射差异，水滴变大与光波长变长会产生几乎相同的条纹，难以区分；加入水的真实色散规律后就能精准锁定两者。",
        "Show the size-parameter degeneracy for constant refractive index, then compare the synthetic case with known water dispersion."
      ],
      figureZh: "assets/figures/zh/joint.png",
      figure: "assets/figures/joint-inversion.png",
      liveKind: "wave",
      command: "python -m rainbowmc.research_workspace run joint"
    },
    {
      key: "mismatch", group: "inverse",
      title: ["简化模型与精确模型的测径偏差", "Full Mie synthetic observations and Debye mismatch"],
      finding: [
        "用更完整的电磁散射精确理论（Mie）生成模拟观测数据，再拿简化波动模型（Debye）去拟合，观察模型简化会导致反推半径偏移多少微米。",
        "Generate synthetic scans with full Mie and inspect how Debye template mismatch shifts the radius residual minimum."
      ],
      figureZh: "assets/figures/zh/mismatch.png",
      figure: "assets/figures/radius_residuals.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.experiments.inverse_mie"
    },
    {
      key: "template", group: "inverse",
      title: ["两种模型拟合同一份数据的对比", "Two monochromatic templates for the same Mie scan"],
      finding: [
        "让简化模型（Debye）和精确模型（Mie）去拟合完全相同的带噪声观测数据，直接对比两者的拟合误差曲线与最终半径偏差。",
        "Fit the same synthetic observation and paired noise with both templates, then compare global residuals and radius errors."
      ],
      figureZh: "assets/figures/zh/templates.png",
      figure: "assets/figures/template_residuals.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.experiments.fit_mie_reference"
    },
    {
      key: "linewidth", group: "inverse",
      title: ["光源纯度（激光线宽）对测径的影响", "Five laser linewidths"],
      finding: [
        "对比 5 档不同纯度的激光光源（线宽 0 到 1 nm），观察光源波长略微展宽后，细碎波动如何被平滑掉，以及对半径测量误差的影响。",
        "Compare radius sensitivity, residual structure and errors across five Gaussian source linewidths."
      ],
      figureZh: "assets/figures/zh/linewidth.png",
      figure: "assets/figures/linewidth_residuals.png",
      liveKind: "wave",
      command: "python -m rainbowmc.experiments.laser_linewidth"
    },
    {
      key: "transition", group: "inverse",
      title: ["光源线宽 0.15–0.50 nm 关键过渡区", "The 0.15–0.50 nm linewidth transition"],
      finding: [
        "精细扫描 0.15–0.50 nm 范围内的 71 档光源线宽，精准定位简化模型与精确模型测径精度发生明显转折的临界范围。",
        "Inspect the 71-point scan, paired error intervals and refined quadrature near the threshold for the stated setup."
      ],
      figureZh: "assets/figures/zh/transition.png",
      figure: "assets/figures/linewidth_transition.png",
      liveKind: "wave",
      command: "python -m rainbowmc.experiments.laser_linewidth_transition"
    },
    {
      key: "matrix", group: "inverse",
      title: ["多粒径、多镜头清晰度综合对比", "Linewidth across radii and angular responses"],
      finding: [
        "横向比较 3 种水滴半径、2 档镜头模糊度和多档噪声条件下的光源线宽效应，全面总结不同实验场景下哪种拟合方案更稳妥。",
        "Compare three radii, two angular responses and multiple noise conditions, including sensitivity of conclusions to the search grid."
      ],
      figureZh: "assets/figures/zh/matrix.png",
      figure: "assets/figures/coverage.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.experiments.linewidth_matrix"
    },
    {
      key: "calibration", group: "inverse",
      title: ["仪器校准不准对测径结果的影响", "Virtual calibration bias and radius inversion"],
      finding: [
        "逐项模拟真实实验中的 3 种仪器误差：角度零点偏了、镜头模糊度估错、光源波长略偏，评估它们分别会让反推水滴半径偏离多少。",
        "Vary the fit-side angle zero, angular response width and center wavelength one at a time. Both templates use the same full Mie observations, synthetic truth and paired noise."
      ],
      figureZh: "assets/figures/zh/mismatch.png",
      figure: "assets/figures/radius_residuals.png",
      liveKind: "radius-scan",
      command: "python -m rainbowmc.research_workspace run calibration-bias"
    }
  ]
};
