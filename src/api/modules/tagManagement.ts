import http from '@/api'
import Tag from '../interface/tagManagement'

/**
 * @name Tag 模块
 */

// 获取 tag 的列表
export const getTagList = () => {
  return http.get<Tag.TagInfo[]>('api/common/tag/listAll')
}
