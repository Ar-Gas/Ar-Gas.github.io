<p align="center">
  <a href="https://ar-gas.github.io/"><img src="https://ar-gas.github.io/img/yamashe.png" width="80" height="80" alt="亚码社"></a>
</p>

<h1 align="center">Ar-Gas 的博客</h1>

<p align="center">写计算机网络实验，也写大学里的观察和思考。</p>

<p align="center">
  <a href="https://ar-gas.github.io/"><strong>首页</strong></a> ·
  <a href="https://ar-gas.github.io/post/">文章</a> ·
  <a href="https://ar-gas.github.io/diary/">日记</a> ·
  <a href="https://ar-gas.github.io/about/">English Résumé</a>
</p>

## 从这两篇读起

- **[CS144 计算机网络笔记 · Lab 0–4](https://ar-gas.github.io/p/cs144-计算机网络笔记lab-0-4/)**  
  从字节流、乱序片段重组，到 TCP 的接收、发送与连接，按实验顺序整理实现和调试笔记。
- **[什么是良好的组织？（大学向）](https://ar-gas.github.io/p/什么是良好的组织大学向/)**  
  从两年学生实验室的经历出发，聊聊大学里的技术组织靠什么让成员愿意留下来、一起做事。

[按年份翻阅](https://ar-gas.github.io/archives/) · [搜索文章](https://ar-gas.github.io/search/) · [订阅 RSS](https://ar-gas.github.io/index.xml)

## 博客源码

博客最初使用 Hexo 和 NexT，现在用 Hugo 构建。当前分支保存仓库首页和历史图片，站点源码在 [master 分支](https://github.com/Ar-Gas/Ar-Gas.github.io/tree/master)。[文章](https://github.com/Ar-Gas/Ar-Gas.github.io/tree/master/content/post)和[日记](https://github.com/Ar-Gas/Ar-Gas.github.io/tree/master/content/diary)用 Markdown 编写，[英文简历](https://github.com/Ar-Gas/Ar-Gas.github.io/blob/master/data/resume.toml)单独维护。

<details>
<summary>本地预览与发布</summary>

安装 Hugo Extended 后，克隆源码并启动预览。命令会同时取回 Stack 主题子模块。

```sh
git clone --branch master --recurse-submodules https://github.com/Ar-Gas/Ar-Gas.github.io.git
cd Ar-Gas.github.io
hugo server
```

打开终端输出的本地地址。推送到 `master` 后，[GitHub Actions](https://github.com/Ar-Gas/Ar-Gas.github.io/actions/workflows/hugo.yaml) 会构建站点并发布到 GitHub Pages。

</details>
