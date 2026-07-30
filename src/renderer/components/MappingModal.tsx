/**
 * MappingModal — deferred for MVP.
 * Sample files auto-map via Task 6; needMapping currently surfaces
 * message.error「请使用含「广告素材」列的表」in analysis-store.
 * Wire importWithMapping IPC here when custom mapping is required.
 */
import React from 'react';
import { Modal } from 'antd';

export type MappingModalProps = {
  open: boolean;
  headers: string[];
  onCancel: () => void;
  onConfirm?: (mapping: Record<string, string>) => void;
};

export const MappingModal: React.FC<MappingModalProps> = ({ open, onCancel }) => (
  <Modal
    title="列映射"
    open={open}
    onCancel={onCancel}
    onOk={onCancel}
    okText="知道了"
    cancelButtonProps={{ style: { display: 'none' } }}
  >
    <p>请使用含「广告素材」列的表。自定义列映射将在后续版本提供。</p>
  </Modal>
);
