// 分类页的动态路由：构建期扫描 content/，为每个分类生成一个页面，
// 外加一个「全部分类」索引页。条目、条目数与分类数都在构建期实测得出，
// 页面上的数字不做手工填写。
import path from 'node:path'
import { collectSiteCategories } from '../../scripts/category-scan.mjs'
import {
  CATEGORY_INDEX_SLUG,
  renderCategoryIndex,
  renderCategoryPage,
} from '../../scripts/categories.mjs'

// 内容目录：本文件在 content/category/ 下，往上一层就是 content/
const contentDir = path.resolve(import.meta.dirname, '..')

export default {
  paths: async () => {
    const categories = await collectSiteCategories(contentDir)
    return [
      ...categories.map((category) => ({
        params: {category: category.slug},
        content: renderCategoryPage(category),
      })),
      {
        params: {category: CATEGORY_INDEX_SLUG},
        content: renderCategoryIndex(categories),
      },
    ]
  },
}
