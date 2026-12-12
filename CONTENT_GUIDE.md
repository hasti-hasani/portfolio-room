# Updating your portfolio

Open `src/content/portfolio.js` in a text editor. Edit the values inside quotation marks. Keep the surrounding commas and brackets. The website displays entries in their order in this file. To reorder entries, move a whole object, including both braces. To remove an entry, delete its object and any extra comma. An empty list looks like `[]` and keeps the section heading visible.

## Introduction, CV and contact

Edit `personal.introduction` to change the About Me paragraph. Put your PDF in `public/cv/` and set `cv` to `"cv/hasti-hasani.pdf"`. Set `email` to your email address and `whatsapp` to your number in international format, including the country code. Use `null` to hide any of these links.

## Education

Replace the empty education list with a list like this and enter your actual details. Omit optional fields you do not need. Enter your grade and credential exactly as awarded. The site only displays what you type.

```js
education: [{
  degree: "Degree as awarded", field: "Field of study",
  university: "Institution", location: "City, country",
  start: "Start date", end: "End date", gpa: "Grade and scale",
  description: "Optional description", thesis: "Thesis title",
  link: "https://example.org/program"
}],
```

## Projects

Upload images to `public/projects/`. Use filenames without spaces. Use paths beginning with `projects/` in the content file. Add another object inside the list for each project.

```js
projects: [{
  title: "Project title", description: "What you made and why",
  year: "Year", category: "Category", role: "Your contribution",
  tools: ["Tool name"], status: "In progress",
  thumbnail: {src: "projects/cover.webp", alt: "Describe the cover"},
  images: [{src: "projects/detail.webp", alt: "Describe the detail"}],
  github: "https://github.com/account/repository",
  demo: "https://example.org/demo", caseStudy: "downloads/case-study.pdf"
}],
```

Put additional downloads such as case studies in `public/downloads/`.

## Research

Upload a paper to `public/research/` and use its relative path in `pdf`. Change `status` as the work progresses. Suggested labels are Research Proposal, In Progress, Manuscript in Preparation, Submitted, Accepted and Published. Include a venue or DOI only when available.

```js
research: [{
  title: "Research title", abstract: "Your abstract",
  status: "In Progress", authors: ["Author name"], supervisor: "Supervisor name",
  year: "Year", venue: "Publication venue", doi: "10.xxxx/identifier",
  pdf: "research/paper.pdf", link: "https://example.org/paper"
}]
```

## Preview and publish

From the project directory, run `npm run dev` and open the local address it prints. Check your entries and links on desktop and phone widths. Run `npm run lint` and `npm run build` before publishing. When you approve the result, commit the edited source and uploaded files to your GitHub repository and push to its main branch. The existing GitHub Pages workflow builds and publishes that branch. Check the deployment in GitHub Actions.
